// behavioural Gowin_DPB: bypass read, normal write mode
module Gowin_DPB(output logic [31:0] douta, doutb, input clka, ocea, cea, reseta, wrea, clkb, oceb, ceb, resetb, wreb, input [11:0] ada, input [31:0] dina, input [11:0] adb, input [31:0] dinb);
logic [31:0] mem[4096];
always_ff @(posedge clka) if (cea) begin if (wrea) mem[ada] <= dina; else douta <= mem[ada]; end
always_ff @(posedge clkb) if (ceb) doutb <= mem[adb];
endmodule
