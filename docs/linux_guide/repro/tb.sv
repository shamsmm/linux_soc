module tb;
bit clk, sysrst_n=1, rst_n, ndmreset; assign rst_n = !ndmreset & sysrst_n;
logic tdo,tdo_en; bit tclk,tdi,tms,trst; wire [7:0] gpio;
soc soc(.*);
initial forever #5 clk=!clk;
string hex, mode; int acc=0; // D-bus accesses the core started
always @(posedge clk) if (soc.dbus_if_core0.bstart && soc.dbus_if_core0.bgnt) acc++;
 logic [31:0] r; int C=0, N=1500;
task dmi(input [1:0] op, input [6:0] a, input [31:0] d, input int w=40);
  @(negedge clk); force soc.dmi_op=op; force soc.dmi_address=a; force soc.dmi_data_o=d; force soc.dmi_start=1;
  @(negedge clk); force soc.dmi_start=0; repeat(w) @(negedge clk); r=soc.dmi_data_i;
endtask
task rl(); $write("R %s C=%0d",hex,C); for(int i=1;i<32;i++) $write(" %08x",soc.core0.rf_u0.data[i]); $write(" | st=%0d pc=%08x halted=%b acc=%0d\n",soc.core0.dbus_state,soc.core0.ibus.addr,soc.halted,acc); endtask
initial begin
  void'($value$plusargs("hex=%s",hex)); void'($value$plusargs("mode=%s",mode)); void'($value$plusargs("C=%d",C)); void'($value$plusargs("N=%d",N));
  $readmemh(hex, soc.rom0.wrapped_mem.mem);
  for(int i=0;i<4096;i++) soc.mem0.wrapped_mem.mem[i]=0;
  force soc.irq_timer0=0;
  #1 sysrst_n=0; trst=0; #11 sysrst_n=1;
  case(mode)
  "run": begin repeat(N) @(posedge clk); rl(); end
  "irq": begin repeat(C) @(posedge clk); #1 force soc.irq_timer0=1; wait(soc.core0.interrupt); @(posedge clk); #1 force soc.irq_timer0=0; /* a level, until it is taken */ repeat(N) @(posedge clk); rl(); end
  "halt": begin repeat(C) @(posedge clk); dmi(2,7'h10,32'h80000001); dmi(2,7'h10,32'h40000001); repeat(N) @(posedge clk); rl(); end
  endcase
  $finish;
end
endmodule
