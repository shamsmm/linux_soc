// 16KB true dual port RAM with byte enables on port A, port B only reads.
// The Gowin_DPB IP has the same eight 4-bit wide blocks but shares one write enable between them,
// so a byte store would overwrite the whole word. Here every byte (two blocks) has its own.
// Simulation uses test/models/ram_dpb.sv instead
module ram_dpb (
    input clk,

    input cea,
    input [3:0] wrea, // one per byte
    input [11:0] ada,
    input [31:0] dina,
    output [31:0] douta,

    input ceb,
    input [11:0] adb,
    output [31:0] doutb
);

genvar i;
generate
    for (i = 0; i < 8; i = i + 1) begin : nibble
        wire [11:0] unused_a, unused_b;

        DPB #(
            .READ_MODE0(1'b0),
            .READ_MODE1(1'b0),
            .WRITE_MODE0(2'b00),
            .WRITE_MODE1(2'b00),
            .BIT_WIDTH_0(4),
            .BIT_WIDTH_1(4),
            .BLK_SEL_0(3'b000),
            .BLK_SEL_1(3'b000),
            .RESET_MODE("SYNC")
        ) dpb_inst (
            .DOA({unused_a, douta[4*i+3:4*i]}),
            .DOB({unused_b, doutb[4*i+3:4*i]}),
            .CLKA(clk),
            .OCEA(1'b1),
            .CEA(cea),
            .RESETA(1'b0),
            .WREA(wrea[i/2]),
            .CLKB(clk),
            .OCEB(1'b1),
            .CEB(ceb),
            .RESETB(1'b0),
            .WREB(1'b0),
            .BLKSELA(3'b000),
            .BLKSELB(3'b000),
            .ADA({ada, 2'b00}),
            .DIA({12'b0, dina[4*i+3:4*i]}),
            .ADB({adb, 2'b00}),
            .DIB(16'b0)
        );
    end
endgenerate

endmodule
