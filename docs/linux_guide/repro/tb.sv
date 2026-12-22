module tb;
bit clk, sysrst_n=1, rst_n, ndmreset; assign rst_n = !ndmreset & sysrst_n;
logic tdo,tdo_en; bit tclk,tdi,tms,trst; wire [7:0] gpio;
soc soc(.*);
initial forever #5 clk=!clk;
string hex, mode; logic [31:0] r; int C=0, N=1500;
task dmi(input [1:0] op, input [6:0] a, input [31:0] d, input int w=40);
  @(negedge clk); force soc.dmi_op=op; force soc.dmi_address=a; force soc.dmi_data_o=d; force soc.dmi_start=1;
  @(negedge clk); force soc.dmi_start=0; repeat(w) @(negedge clk); r=soc.dmi_data_i;
endtask
task rl(); $write("R %s C=%0d",hex,C); for(int i=1;i<32;i++) $write(" %08x",soc.core0.rf_u0.data[i]); $write(" | st=%0d pc=%08x halted=%b\n",soc.core0.dbus_state,soc.core0.ibus.addr,soc.halted); endtask
initial begin
  void'($value$plusargs("hex=%s",hex)); void'($value$plusargs("mode=%s",mode)); void'($value$plusargs("C=%d",C)); void'($value$plusargs("N=%d",N));
  $readmemh(hex, soc.rom0.wrapped_mem.mem);
  for(int i=0;i<4096;i++) soc.mem0.wrapped_mem.mem[i]=0;
  force soc.irq_timer0=0;
  #1 sysrst_n=0; trst=0; #11 sysrst_n=1;
  case(mode)
  "run": begin repeat(N) @(posedge clk); rl(); end
  "irq": begin repeat(C) @(posedge clk); #1 force soc.irq_timer0=1; @(posedge clk); #1 force soc.irq_timer0=0; repeat(N) @(posedge clk); rl(); end
  "step": begin dmi(2,7'h10,32'h80000001); dmi(2,7'h04,32'h20000000); dmi(2,7'h17,32'h002307b1); dmi(2,7'h04,32'h40000007); dmi(2,7'h17,32'h002307b0); for(int i=0;i<4;i++) begin dmi(2,7'h10,32'h40000001); $display("step dpc=%08x x5=%08x",soc.core0.dpc,soc.core0.rf_u0.data[5]); end end
  "halt": begin repeat(C) @(posedge clk); dmi(2,7'h10,32'h80000001); dmi(2,7'h10,32'h40000001); repeat(N) @(posedge clk); rl(); end
  "dbg": begin
    release soc.irq_timer0;
    dmi(2,7'h10,32'h80000001);
    dmi(2,7'h04,32'hCAFE0005); dmi(2,7'h17,32'h00231005); $display("GPR x5 write via regno 0x1005: x5=%08x cmderr=%0d",soc.core0.rf_u0.data[5],soc.debug_module.abstractcs.cmderr);
    dmi(2,7'h17,32'h00221005); $display("GPR x5 readback data0=%08x",soc.debug_module.data0);
    dmi(2,7'h17,32'h00221020); $display("FPR f0 (absent) read: cmderr=%0d",soc.debug_module.abstractcs.cmderr);
    dmi(2,7'h17,32'h00220340); $display("mscratch (absent) read: cmderr=%0d",soc.debug_module.abstractcs.cmderr);
    dmi(2,7'h38,32'h00040000); dmi(2,7'h39,32'hF0000010); dmi(2,7'h3c,32'h00001234);
    $display("mtimecmp before addr write=%08x",soc.clint0.mtimecmp); dmi(2,7'h39,32'hE2004000); $display("mtimecmp after ONLY setting sbaddress0=%08x",soc.clint0.mtimecmp);
    dmi(2,7'h38,32'h00140000); dmi(2,7'h39,32'hE200BFF8); r=soc.clint0.mtime; repeat(50) @(negedge clk); $display("mtime after debugger read: %0d, 50 clks later %0d",r,soc.clint0.mtime);
    dmi(2,7'h38,32'h00050000); dmi(2,7'h39,32'h30000000); $display("autoinc + GPIO: no access issued, sbaddress0=%08x",soc.debug_module.sbaddress0);
    dmi(2,7'h38,32'h00040000); dmi(2,7'h39,32'hF0000010); dmi(2,7'h10,32'h40000001); $display("running=%b",soc.running);
    dmi(2,7'h3c,32'h5555AAAA); $display("SBA write while running: sberror=%0d mem=%08x",soc.debug_module.sbcs.sberror,soc.mem0.wrapped_mem.mem[4]);
    dmi(2,7'h38,32'h00047000);
    dmi(2,7'h10,32'h80000001); dmi(2,7'h39,32'hF0000010); dmi(2,7'h3c,32'h1,0); dmi(2,7'h3c,32'h2,0); dmi(2,7'h3c,32'h3,0); repeat(20) @(posedge clk); $display("back-to-back SBA: sbbusyerror=%b sberror=%0d mem=%08x",soc.debug_module.sbcs.sbbusyerror,soc.debug_module.sbcs.sberror,soc.mem0.wrapped_mem.mem[4]);
  end endcase
  $finish;
end
endmodule
