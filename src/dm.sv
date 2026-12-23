import instructions::*;
import bus_if_types_pkg::*;
// Single hart DM
module dm(
    // DMI trivial bus
    input bit dmi_start, // must be synchronized to this clock domain
    output bit dmi_finish,
    input logic [1:0] dmi_op,
    input logic [33:2] dmi_data_o,
    output logic [33:2] dmi_data_i,
    input logic [7+33:34] dmi_address,

    // RV-core
    output bit haltreq,
    output bit resumereq,
    output bit resethaltreq,
    input bit halted,
    input bit running,
    input bit resumeack,
    input bit reset,

    // abstract command
    output access_register_command_control_t dbg_arcc,
    input logic [31:0] dbg_regout,
    input logic dbg_regvalid, // register in dbg_arcc exists
    output logic [31:0] dbg_rwrdata,

    // Platform 
    output bit ndmreset,

    // System Bus
    master_bus_if.master dbus,

    // reset and clock
    input bit clk,
    input bit rst_n
);

logic [31:0] data0, data1, data2, sbaddress0, sbdata0;
dmcontrol_t dmcontrol;
abstractcs_t abstractcs;
hartinfo_t hartinfo;
command_t command;
dmstatus_t dmstatus;
sbcs_t sbcs; // system bus access

// DMI FSM
typedef enum logic [1:0] {
    IDLE,
    EXECUTING,
    FINISH
} state_e;

state_e state, next_state;

// too much but whatever
always_comb begin
    dmi_finish = state == FINISH;
    case(state)
        IDLE: next_state = dmi_start ? EXECUTING : IDLE;
        EXECUTING: next_state = FINISH;
        FINISH: next_state = IDLE;
        default: next_state = IDLE;
    endcase
end

always_ff @(posedge clk, negedge rst_n)
    if (!rst_n)
        state <= IDLE;
    else
        state <= next_state;


// abstract FSM
typedef enum logic [3:0] {
    AIDLE,
    APARSE,
    ANOTSUPPORTED,
    AREGACCESS,
    AEXECUTING,
    ANOTHALTED,
    ANOREGISTER,
    AFINISHREGACCESS
} astate_e;

astate_e astate, next_astate;

always_ff @(posedge clk, negedge rst_n)
    if (!rst_n)
        astate <= AIDLE;
    else
        astate <= next_astate;

always_comb begin
    dbg_rwrdata = data0; // in Register Access

    case(astate)
        AIDLE: next_astate = dmi_start && dmi_op == 2 && dmi_address == 7'h17 && abstractcs.cmderr == 0 ? APARSE : AIDLE;
        APARSE: next_astate = command.cmdtype == 0 ? (arcc_supported ? (halted ? AREGACCESS : ANOTHALTED) : ANOTSUPPORTED) : ANOTSUPPORTED;
        ANOTHALTED: next_astate = AIDLE;
        ANOTSUPPORTED: next_astate = AIDLE;
        AREGACCESS: next_astate = (arcc.transfer && !dbg_regvalid) ? ANOREGISTER : AFINISHREGACCESS;
        ANOREGISTER: next_astate = AIDLE;
        AFINISHREGACCESS: next_astate = AIDLE;
        default: next_astate = AIDLE;
    endcase
end

access_register_command_control_t arcc;

// 32-bit registers only, no program buffer to execute
logic arcc_supported;
always_comb arcc_supported = (!arcc.transfer || arcc.aarsize == 2) && !arcc.postexec && !arcc.aarpostincrement;

// Register Access
always_comb begin
    arcc = command.control;

    if (astate == AREGACCESS || astate == AFINISHREGACCESS)
        dbg_arcc = arcc;
    else
        dbg_arcc = 0;
end
        
logic anyhavereset, anyresumeack;

always_ff @(posedge clk, negedge rst_n)
    if (!rst_n) begin
        anyresumeack <= 0;
    end else begin 
        if (resumeack)
            anyresumeack <= 1;
            
        if (resumereq && halted)
            anyresumeack <= 0;

        if (reset)
            anyhavereset <= 1;
        else if (dmi_start && dmi_op == 2 && dmi_address == 7'h10 && dmi_data_o_dmcontrol.ackhavereset)
            anyhavereset <= 0;
    end

always_comb begin
    ndmreset = dmcontrol.ndmreset;

    dmstatus = '0;
    dmstatus.version = 2;
    dmstatus.hasresethaltreq = 0; // TODO: enable it
    dmstatus.authenticated = 1;
    dmstatus.anyhalted = halted;
    dmstatus.allhalted = dmstatus.anyhalted; // only single hart
    dmstatus.anyrunning = running;
    dmstatus.allrunning = dmstatus.anyrunning; // only single hart
    dmstatus.anyresumeack = anyresumeack;
    dmstatus.allresumeack = dmstatus.anyresumeack;
    dmstatus.anyhavereset = anyhavereset;
    dmstatus.allhavereset = dmstatus.anyhavereset;

    hartinfo.nscratch = 2;
    hartinfo.dataaccess = 0;
    hartinfo.datasize = 3;
    hartinfo.dataaddr = 0; // Debug data is at 0x00000000

    dmi_data_o_dmcontrol = dmcontrol_t'(dmi_data_o);
    dmi_data_o_abstracts = abstractcs_t'(dmi_data_o);
    dmi_data_o_sbcs = sbcs_t'(dmi_data_o);
end

dmcontrol_t dmi_data_o_dmcontrol;
abstractcs_t dmi_data_o_abstracts;
sbcs_t dmi_data_o_sbcs;

enum logic {TIDLE, TACTION} toggle_resume;

always_ff @(posedge clk, negedge rst_n)
    if (!rst_n) begin
        haltreq <= 0;
        toggle_resume <= TIDLE;
    end else begin
        // Keep asking, the core may have to finish a bus access first
        if (dmi_start && dmi_op == 2 && dmi_address == 7'h10)
            haltreq <= dmi_data_o_dmcontrol.haltreq && dmi_data_o_dmcontrol.dmactive;
        else if (halted)
            haltreq <= 0;

        if (dmi_start && dmi_op == 2 && dmi_address == 7'h10 && dmi_data_o_dmcontrol.resumereq)
            toggle_resume <= TACTION;
        else if (toggle_resume == TACTION)
            toggle_resume <= TIDLE;
    end

always_comb begin 
    resumereq = toggle_resume == TACTION;
end

always_ff @(posedge clk, negedge rst_n)
    if (!rst_n) begin
        dmcontrol <= 0;
        resethaltreq <= 0;
        abstractcs <= {3'h0, 5'd0, 11'h0, 1'b0, 1'h0, 3'h0, 4'h0, 4'h3};
        sbcs <= {3'd1, 6'b0, 1'b0, 1'b0, 1'b0, 3'd2, 1'b0, 1'b0, 3'b0, 7'd32, 5'b00111};
    end else begin
        // Read registered
        if (dmi_start && dmi_op == 1)
            case(dmi_address)
                7'h04: dmi_data_i = data0;
                7'h05: dmi_data_i = data1;
                7'h06: dmi_data_i = data2;
                7'h10: dmi_data_i = dmcontrol; // 
                7'h11: dmi_data_i = dmstatus; //
                7'h12: dmi_data_i = hartinfo; //
                7'h16: dmi_data_i = abstractcs; //
                7'h38: dmi_data_i = sbcs; //
                7'h39: dmi_data_i = sbaddress0;
                7'h3C: dmi_data_i = sbdata0; // side effects
                default: dmi_data_i = 0; 
            endcase

        // SB
        sbcs.sbbusy <= sb_busy;

        if (dbus_state == BSBACCESSERROR) // OpenOCD should be smart enough, but gdb is dumb
            sbcs.sberror <= 4;
        else if (dbus_state == BSBALIGNERROR)
            sbcs.sberror <= 3;
        else if (dbus_state == BSBBADADDRESS)
            sbcs.sberror <= 2;
        else if (dbus_state == BSBACCESSTIMEOUT)
            sbcs.sberror <= 1;
        

        if (sb_finished && sbcs.sbautoincrement)
            sbaddress0 <= sbaddress0 + (32'd1 << sbcs.sbaccess); // by the size of the access

        if (sb_finished && !sb_write)
            sbdata0 <= dbus.rdata;

        start_dbus_r_transaction <= 0;
        start_dbus_w_transaction <= 0;
        if (sb_touched && sb_busy)
            sbcs.sbbusyerror <= 1; // came too early, nothing else happens
        else if (sbcs.sberror == 0 && sbcs.sbbusyerror == 0) begin
            if ((dmi_start && dmi_op == 2 && dmi_address == 7'h39 && sbcs.sbreadonaddr) || (dmi_start && dmi_op == 1 && dmi_address == 7'h3C && sbcs.sbreadondata))
                start_dbus_r_transaction <= 1;
            else if (dmi_start && dmi_op == 2 && dmi_address == 7'h3C)
                start_dbus_w_transaction <= 1;
        end

        // Rest
        if (astate == AFINISHREGACCESS && dbg_arcc.transfer & !dbg_arcc.write) // read from it
            data0 <= dbg_regout;
        
        abstractcs.busy <= astate != AIDLE;

        if (abstractcs.cmderr == 0 && astate != AIDLE && ((dmi_address == 7'h17 || dmi_address == 7'h16 || dmi_address == 7'h18) && dmi_start && dmi_op == 2 || dmi_start && (dmi_address == 7'h04 || dmi_address == 7'h05 || dmi_address == 7'h06)))
            abstractcs.cmderr <= 3'd1;

        if (astate == ANOTSUPPORTED)
            abstractcs.cmderr <= 3'd2;

        if (astate == ANOTHALTED)
            abstractcs.cmderr <= 3'd4;

        if (astate == ANOREGISTER)
            abstractcs.cmderr <= 3'd3; // same as what an access from the hart gives: exception

        if (dmi_start && dmi_op == 2) begin
            case(dmi_address)
                7'h10: begin
                    if (!dmi_data_o_dmcontrol.dmactive) begin // writing 0 always reset the hole thing
                        // reset DM
                        dmcontrol <= 0;
                        resethaltreq <= 0;
                        abstractcs <= {3'h0, 5'd0, 11'h0, 1'b0, 1'h0, 3'h0, 4'h0, 4'h3};
                        sbcs <= {3'd1, 6'b0, 1'b0, 1'b0, 1'b0, 3'd2, 1'b0, 1'b0, 3'b0, 7'd32, 5'b00111};
                    end else begin
                        if (dmi_data_o_dmcontrol.setresethaltreq) begin
                            resethaltreq <= 1;
                        end else if(dmi_data_o_dmcontrol.clrresethaltreq) begin
                            resethaltreq <= 0;
                        end 
                        
                        // halt and resume taken care of by FSMs

                        dmcontrol.ndmreset <= dmi_data_o_dmcontrol.ndmreset;
                        dmcontrol.dmactive <= dmi_data_o_dmcontrol.dmactive;
                    end
                end
                7'h16: begin
                    abstractcs.cmderr <= abstractcs.cmderr & ~dmi_data_o_abstracts.cmderr; // W1C
                end
                7'h17: command <= dmi_data_o;
                7'h04: data0 <= dmi_data_o;
                7'h05: data1 <= dmi_data_o;
                7'h06: data2 <= dmi_data_o;
                7'h38: begin
                    sbcs.sberror <= sbcs.sberror & ~dmi_data_o_sbcs.sberror; // W1C

                    if (dmi_data_o_sbcs.sbbusyerror == 1'b1)
                        sbcs.sbbusyerror <= 0;

                    sbcs.sbreadonaddr <= dmi_data_o_sbcs.sbreadonaddr;
                    sbcs.sbaccess <= dmi_data_o_sbcs.sbaccess;
                    sbcs.sbautoincrement <= dmi_data_o_sbcs.sbautoincrement;
                    sbcs.sbreadondata <= dmi_data_o_sbcs.sbreadondata;
                end
                7'h39: if (!sb_busy) sbaddress0 <= dmi_data_o;
                7'h3C: if (!sb_busy) sbdata0 <= dmi_data_o;
                default:;
            endcase
        end
    end

// D-bus
typedef enum logic [2:0] {BIDLE, BSTART, BONGOING, BSBACCESSERROR, BSBALIGNERROR, BSBBADADDRESS, BSBACCESSTIMEOUT} bus_state_e;
bus_state_e dbus_state, next_dbus_state;
logic [4:0] timeout;

logic start_dbus_r_transaction, start_dbus_w_transaction; // when sbcs written or read from data0 or written to address0
logic sb_write; // direction of the access in progress
logic sb_busy, sb_touched, sb_finished, sb_misaligned;

always_comb begin
    sb_busy = dbus_state != BIDLE || start_dbus_r_transaction || start_dbus_w_transaction;
    sb_touched = dmi_start && ((dmi_op == 2 && dmi_address == 7'h39) || (dmi_op inside {1, 2} && dmi_address == 7'h3C));
    sb_finished = dbus.bdone && !dbus.berror && ((dbus_state == BSTART && dbus.bgnt) || dbus_state == BONGOING);
    sb_misaligned = (sbcs.sbaccess == 1 && sbaddress0[0]) || (sbcs.sbaccess == 2 && sbaddress0[1:0] != 0);
end

always_ff @(posedge clk or negedge rst_n) begin
    if (!rst_n) begin
        dbus_state <= BIDLE;
        sb_write <= 0;
        timeout <= 0;
    end else begin
        dbus_state <= next_dbus_state;

        if (dbus_state == BIDLE)
            sb_write <= start_dbus_w_transaction;

        if (dbus_state inside {BSTART, BONGOING})
            timeout <= timeout + 5'd1;
        else
            timeout <= 0;
    end
end

always_comb begin
    case(dbus_state)
        BIDLE: begin
            if (!(start_dbus_r_transaction | start_dbus_w_transaction))
                next_dbus_state = BIDLE;
            else if (sbcs.sbaccess > 2)
                next_dbus_state = BSBACCESSERROR;
            else if (sb_misaligned)
                next_dbus_state = BSBALIGNERROR;
            else
                next_dbus_state = BSTART;
        end
        BSTART, BONGOING: begin
            if (dbus_state == BSTART && !dbus.bgnt) // core is using the bus
                next_dbus_state = BSTART;
            else if (dbus.berror)
                next_dbus_state = BSBBADADDRESS;
            else if (dbus.bdone)
                next_dbus_state = BIDLE;
            else
                next_dbus_state = BONGOING;

            if (timeout >= 20 && !dbus.bdone)
                next_dbus_state = BSBACCESSTIMEOUT;
        end
        default: next_dbus_state = BIDLE; // errors are stored in sbcs in this cycle
    endcase
end

always_comb begin
    dbus.wdata = sbdata0; // always writing from data in register
    dbus.bstart = dbus_state == BSTART;
    dbus.ttype = sb_write ? WRITE : READ;
    dbus.breq = dbus_state inside {BSTART, BONGOING};
    dbus.addr = sbaddress0;
    dbus.tsize = tsize_e'(sbcs.sbaccess);
end

endmodule