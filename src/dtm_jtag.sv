module dtm_jtag (
    // JTAG signals
    output logic tdo,
    output logic tdo_en,
    input  logic tclk, // TCLK
    input  logic tdi,
    input  logic tms,
    input  logic trst,

    // DMI trivial bus
    output bit dmi_start,
    input bit dmi_finish,
    output logic [1:0] dmi_op,
    output logic [33:2] dmi_data_o,
    input logic [33:2] dmi_data_i,
    output logic [7+33:34] dmi_address,
    
    // clock and reset
    input bit clk,
    input bit rst_n
);

import jtag::*;

logic [5:0] ir_shift;
logic [7+33:0] dr;
logic [0:0] bypass;

localparam int unsigned IDCODE_VALUE = 32'h1BEEF001;

typedef enum logic [5:0] {
    BYPASS  = 6'h3F, // all ones by the JTAG standard, unknown instructions do the same
    IDCODE  = 6'h01,
    DTM     = 6'h10,
    DMI     = 6'h11
} jtag_instruction_t;

typedef enum logic [11:10] {
    NOERROR = 0,
    RESERVED = 1,
    FAILED = 2,
    STILL_IN_PROGRESS = 3
} dmistat_e;

typedef struct packed {
    logic [31:18] _31_18;
    logic dmihardreset;
    logic dmireset;
    logic _15;
    logic [14:12] idle;
    dmistat_e dmistat;
    logic [9:4] abits;
    logic [3:0] version;
} dtmcs_t;

// Crossing between tclk and clk: the sender keeps its data stable and flips one bit,
// only that bit goes through the synchronizers. Request and response bits differ while a transaction is running.
logic req, ack; // req flips in tclk domain, ack flips in clk domain
logic [2:0] req_sync;
logic [1:0] ack_sync;
logic [40:0] dmi_request; // stable from before req flips until the next request
logic [33:2] dmi_response; // stable from before ack flips until the next response
logic dmi_busy;

logic cdc_rst_n; // both sides together, or they would disagree on what is pending
assign cdc_rst_n = trst & rst_n;

always_comb begin
    {dmi_address, dmi_data_o, dmi_op} = dmi_request;
    dmi_start = req_sync[2] != req_sync[1];
    dmi_busy = req != ack_sync[1];
end

always_ff @(posedge clk, negedge cdc_rst_n)
    if (!cdc_rst_n) begin
        req_sync <= 0;
        ack <= 0;
        dmi_response <= 0;
    end else begin
        req_sync <= {req_sync[1:0], req};
        if (dmi_finish) begin
            dmi_response <= dmi_data_i;
            ack <= !ack;
        end
    end

always_ff @(posedge tclk, negedge cdc_rst_n)
    if (!cdc_rst_n)
        ack_sync <= 0;
    else
        ack_sync <= {ack_sync[0], ack};

always_ff @(negedge tclk, negedge cdc_rst_n)
    if (!cdc_rst_n) begin
        req <= 0;
        dmi_request <= 0;
    end else if (state == UPDATE_DR && ir == DMI && dr[1:0] inside {2'd1, 2'd2} && dmistat == NOERROR && !dmi_busy) begin
        dmi_request <= dr;
        req <= !req;
    end

jtag_state_t state, next_state;
jtag_instruction_t ir;
dtmcs_t dtmcs;

always_comb begin
    dtmcs = '0;
    dtmcs.version = 1;
    dtmcs.abits = 7;
    dtmcs.dmistat = dmistat;
    dtmcs.idle = 7; // Wait a lot
end

assign tdo_en = (state == SHIFT_DR || state == SHIFT_IR);

always_ff @(negedge tclk, negedge trst)
    if (!trst)
        tdo <= 0;
    else
        case (state)
            TEST_LOGIC_RESET: tdo <= 0;
            SHIFT_IR: tdo <= ir_shift[0];
            SHIFT_DR: begin
                case(ir)
                    IDCODE, DTM, DMI: begin
                        tdo <= dr[0];
                    end
                    default: tdo <= bypass;
                endcase
            end
            default:;
        endcase

always_ff @(negedge tclk, negedge trst)
    if (!trst) begin
        ir <= IDCODE;
    end else
        case(state)
            TEST_LOGIC_RESET: ir <= IDCODE;
            UPDATE_IR: ir <= jtag_instruction_t'(ir_shift);
            default:;
        endcase

dmistat_e dmistat;
always_ff @(posedge tclk, negedge trst)
    if (!trst)
        dmistat <= NOERROR;
    else
        if (state == UPDATE_DR && ir == DTM && (dr[17:16] != 0)) // dmireset or dmihardreset
            dmistat <= NOERROR;
        else if (dmistat == NOERROR) // first error only (sticky)
            if (state == CAPTURE_DR && ir == DMI)
                dmistat <= dmi_error;

dmistat_e dmi_error;
always_comb dmi_error = dmi_busy ? STILL_IN_PROGRESS : NOERROR;

always_ff @(posedge tclk or negedge trst) begin
    if (!trst) begin
        dr <= {9'b0, IDCODE_VALUE};
        bypass <= 0;
    end else begin
        case (state)
            TEST_LOGIC_RESET: begin
                dr <= {9'b0, IDCODE_VALUE};
                bypass <= 0;
            end
            CAPTURE_IR: ir_shift <= 6'b0000_01;
            SHIFT_IR: begin
                ir_shift <= {tdi, ir_shift[5:1]};
            end
            CAPTURE_DR: begin
                case(ir)
                    IDCODE: dr <= {9'b0, IDCODE_VALUE};
                    DTM: dr <= {9'b0, dtmcs};
                    DMI: dr <= {dmi_request[40:34], dmi_response, dmistat != NOERROR ? dmistat : dmi_error};
                    default: bypass <= 0;
                endcase
            end
            SHIFT_DR: begin
                case(ir)
                    IDCODE, DTM: begin
                        dr <= {9'b0, tdi, dr[31:1]};
                    end
                    DMI: begin
                        dr <= {tdi, dr[7+33:1]};
                    end
                    default: bypass <= tdi; // Default to BYPASS
                endcase
            end
            default:;
        endcase
    end
end

always_ff @(posedge tclk or negedge trst) begin
    if (!trst) begin
        state <= TEST_LOGIC_RESET;
    end else begin
        state <= next_state;
    end
end

always_comb begin
    unique case(state)
        TEST_LOGIC_RESET: next_state = tms ? TEST_LOGIC_RESET : RUN_TEST_IDLE;
        RUN_TEST_IDLE:    next_state = tms ? SELECT_DR_SCAN : RUN_TEST_IDLE;
        SELECT_DR_SCAN:   next_state = tms ? SELECT_IR_SCAN : CAPTURE_DR;
        CAPTURE_DR:       next_state = tms ? EXIT1_DR : SHIFT_DR;
        SHIFT_DR:         next_state = tms ? EXIT1_DR : SHIFT_DR;
        EXIT1_DR:         next_state = tms ? UPDATE_DR : PAUSE_DR;
        PAUSE_DR:         next_state = tms ? EXIT2_DR : PAUSE_DR;
        EXIT2_DR:         next_state = tms ? UPDATE_DR : SHIFT_DR;
        UPDATE_DR:        next_state = tms ? SELECT_DR_SCAN : RUN_TEST_IDLE;
        SELECT_IR_SCAN:   next_state = tms ? TEST_LOGIC_RESET : CAPTURE_IR;
        CAPTURE_IR:       next_state = tms ? EXIT1_IR : SHIFT_IR;
        SHIFT_IR:         next_state = tms ? EXIT1_IR : SHIFT_IR;
        EXIT1_IR:         next_state = tms ? UPDATE_IR : PAUSE_IR;
        PAUSE_IR:         next_state = tms ? EXIT2_IR : PAUSE_IR;
        EXIT2_IR:         next_state = tms ? UPDATE_IR : SHIFT_IR;
        UPDATE_IR:        next_state = tms ? SELECT_DR_SCAN : RUN_TEST_IDLE;
        default:          next_state = TEST_LOGIC_RESET;
    endcase
end

endmodule