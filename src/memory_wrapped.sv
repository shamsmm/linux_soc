// 16KB RAM two ports, 1 Read only, other read and write
module memory_wrapped (
    slave_bus_if.slave ibus,
    slave_bus_if.slave dbus,
    input bit clk,
    input bit rst_n
);

logic error, error2; // outside of the 16KB or bad size
logic [3:0] byte_en;
logic [31:0] wdata;

enum logic {AD, DO} state, next_state, state2, next_state2;

always_ff @(posedge clk, negedge rst_n)
    if (!rst_n) begin
        state2 <= AD;
    end else begin
        state2 <= next_state2;
    end

always_comb begin
    case(state2)
        AD: next_state2 = (ibus.bstart && ibus.ss && !error2) ? DO : AD;
        DO: next_state2 = AD;
    endcase
end

always_comb begin
    ibus.bdone = 0;
    case(state2)
        AD: ibus.bdone = 0;
        DO: ibus.bdone = 1;
    endcase
end

always_ff @(posedge clk, negedge rst_n)
    if (!rst_n)
        state <= AD;
    else    
        state <= next_state;

always_comb begin
    case(state)
        AD: next_state = (dbus.bstart && dbus.ss && !error) ? DO : AD;
        DO: next_state = AD;
    endcase
end

always_comb begin
    dbus.bdone = 0;
    case(state)
        AD: dbus.bdone = 0;
        DO: dbus.bdone = 1;
    endcase
end

logic [31:0] douta;

// The bus always carries bytes and halfwords in the low bits, moving them to their place is done here.
// An access that is not aligned to its size never gets here, the core and the debug module check for it
always_comb begin
    dbus.rdata = douta;
    wdata = dbus.wdata;
    byte_en = 4'b1111;
    error = dbus.addr[27:14] != 0;

    case(dbus.tsize)
        WORD:;
        HALFWORD: begin
            dbus.rdata = {16'b0, dbus.addr[1] ? douta[31:16] : douta[15:0]};
            wdata = {2{dbus.wdata[15:0]}};
            byte_en = dbus.addr[1] ? 4'b1100 : 4'b0011;
        end
        BYTE: begin
            case(dbus.addr[1:0])
                2'b00: dbus.rdata = {24'b0, douta[7:0]};
                2'b01: dbus.rdata = {24'b0, douta[15:8]};
                2'b10: dbus.rdata = {24'b0, douta[23:16]};
                2'b11: dbus.rdata = {24'b0, douta[31:24]};
            endcase
            wdata = {4{dbus.wdata[7:0]}};
            byte_en = 4'b0001 << dbus.addr[1:0];
        end
        default: error = 1;
    endcase

    error2 = ibus.addr[27:14] != 0;
    dbus.berror = error;
    ibus.berror = error2;
end

ram_dpb wrapped_mem(
    .clk(clk),

    .cea(dbus.ss),
    .wrea((dbus.ss && dbus.bstart && dbus.ttype == WRITE && !error) ? byte_en : 4'b0),
    .ada(dbus.addr[13:2]),
    .dina(wdata),
    .douta(douta),

    .ceb(ibus.ss),
    .adb(ibus.addr[13:2]),
    .doutb(ibus.rdata)
);

endmodule