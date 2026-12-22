/* Extends bugs.js: severity, evidence, owner and corrections for the original 26, plus new findings.
   ev: "sim" = reproduced in Verilator, "read" = found by reading the RTL only.
   owner: A = core lane, B = platform lane. */
(function () {
  const S = window.SOCG;
  const by = {}; S.bugs.forEach(b => { by[b.id] = b; });
  const meta = {
    S1: ["critical","sim","B","Stored 0x8899AABB, then sb 0x55. The word read back as 0x00000055. Also reachable from GDB: a debugger byte write of AA at offset 1 turned 11223344 into 000000AA."],
    S2: ["critical","sim","A","ecall at 0x20000034 saved mepc 0x2000003C. ebreak at 0x20000004 saved dpc 0x2000000C. Both are PC+8."],
    S3: ["high","sim","A","mcause read 0 in the handler after ecall and after an illegal fence."],
    S4: ["high","sim","A","With MIE = 0, ecall was skipped and the next two instructions ran."],
    S5: ["high","sim","A","With a handler that rearms the timer but does not clear mip, the handler was entered 83 times in 1500 cycles."],
    S6: ["high","sim","A","The timer interrupt was taken with mie = 0."],
    S7: ["critical","sim","B","lh at offset 0 of 0x8899AABB returned 0xFFFF8899, the upper half."],
    S8: ["critical","sim","A","srai of -8 by 1 returned 0x7FFFFFFC."],
    S9: ["critical","sim","A","blt 3,5 was not taken, bge 3,5 was taken, blt -3,-5 was taken. blt -3,3 was correct."],
    S10: ["high","sim","A","sll of 1 by 33 returned 0 instead of 2."],
    S11: ["medium","read","B",""],
    S12: ["high","read","B","Not visible in simulation, because the testbench has no clock divider (T7)."],
    S13: ["high","sim","B","A CPU lw from 0x50000000 never completed. The same address from the debugger now returns sberror = 2."],
    L1: ["high","sim","A","fence entered the trap handler as an illegal instruction."],
    L2: ["medium","sim","A","sret executed as a NOP."],
    L3: ["medium","read","A",""], L4: ["medium","read","A",""], L5: ["low","read","A",""],
    O3: ["high","sim","A","mul 6,7 left rd at 0 and raised no trap."],
    O9: ["high","sim","B","MTIP was already set right after reset, before any timer setup."],
    B4: ["medium","read","B",""], T1: ["high","read","B",""], T2: ["medium","read","B",""],
    T3: ["high","read","B","The simulation RAM is 1 KB and the FPGA RAM is 16 KB. The simulation halfword read is correct while the FPGA one is not, so S7 can never show up in your normal runs."],
    T4: ["medium","read","A",""], T5: ["medium","read","A",""]
  };
  for (const id in meta) { const m = meta[id]; Object.assign(by[id], { sev: m[0], ev: m[1], owner: m[2], proof: m[3] }); }

  /* corrections */
  by.S9.why = "Correction to the first version of this guide: operands with the <em>same</em> sign fail whenever the subtraction changes sign, which includes everyday cases such as 3 &lt; 5. Loops and array bounds checks in compiled C take the wrong path.";
  by.S2.what += " Update: the single-step path uses the same expression. It appears to give the right address only because of D1.";
  by.S2.fix = "Save ma_wb.pc for ecall, ebreak and illegal instructions. Save ma_wb.next_pc for a completed step.";
  by.S13.what += " Update: commit 6796869 fixed this for the debugger only, with an address check and a 20-cycle timeout. The CPU path is unchanged.";
  by.S13.title = "Unmapped CPU accesses hang the bus forever";
  by.S1.fix = "Covered by the Wishbone move: drive SEL[3:0] from the core and connect it to the RAM byte enables. The Gowin RAM must be regenerated with byte enables.";
  by.S13.fix = "Covered by the Wishbone move: the interconnect answers ERR for unmapped addresses, and the core raises an access fault.";
  ["S1", "S7", "S13"].forEach(id => { by[id].phase = "WB"; });
  by.S12.why = "Update: this is worse than a freeze. The debug module runs on the clock that ndmreset stops, so it can no longer receive the command that would clear ndmreset. Expect to need the board reset button after a debugger reset.";
  by.T2.why = "Simulation passes while the RTL bugs in this list are still present.";

  const n = (id, cat, sev, ev, owner, phase, nodes, loc, title, what, why, fix, proof) => S.bugs.push({
    id, cat, sev, ev, owner, phase, nodes, loc, title, what, why, fix, proof, isNew: true,
    catLabel: { S: "RTL", L: "ISA", D: "Debug", B: "Build", T: "Test" }[cat]
  });
  const core = "src/rv_core/rv_core.sv", dm = "src/dm.sv", dtm = "src/dtm_jtag.sv";

  n("S14","S","critical","sim","A","P0",["mem"], core + ":213-220, 812-814",
    "A taken branch followed by a load or store hangs the core",
    "When a taken branch or jump reaches write-back while the next instruction in memory is a load or store in EX/MA, the flush clears EX/MA but the D-bus FSM still moves to START. The address is now 0, which is unmapped, so bdone never comes and the FSM stays in ONGOING.",
    "No interrupt or odd code is needed, only a stall that lets the load catch up with the branch. Compiled C will hit this constantly.",
    "Do not start a transaction in a flush cycle: add <code>&amp;&amp; !flush</code> to the IDLE arm of next_dbus_state.",
    "In the first fuzz run (leaving out operations with other known bugs), 53 of 300 random programs failed. All 53 ended stuck in ONGOING. Two were traced cycle by cycle to this cause. With the fix, none hang.");
  n("S15","S","critical","sim","A","P0",["mem","wb"], core + ":136-137, 213-220",
    "An interrupt or debugger halt during a memory access hangs the core",
    "Interrupts and halts flush the pipeline without waiting for the D-bus. An access that is in flight loses its address, and the FSM waits forever.",
    "The timer tick will eventually land on a load. Linux takes ticks continuously, so this is a certain hang.",
    "Accept interrupts and halts only when the D-bus is idle and no access is about to start.",
    "One interrupt was placed at each of 56 cycles in a short program: 8 hung. Halt and resume at each of 41 cycles: 13 hung. With the candidate fixes: 0 of 56 and 0 of 41.");
  n("S16","S","critical","sim","A","P0",["wb"], core + ":146-150, 981",
    "The interrupted instruction runs twice",
    "The instruction in write-back commits its register write, but its own PC is saved as the return address, so it runs again after mret or resume.",
    "Counters gain extra increments. A load that overwrites its own base register reloads from a wrong address. Stores to a UART would send a character twice.",
    "If the write-back stage holds a valid instruction, save ma_wb.next_pc. Hold interrupts off while a CSR write or mret is in write-back.",
    "Four addi x5,x5,1 instructions gave x5 = 5 at 4 of 56 interrupt points and 4 of 41 halt points. With the candidate fixes, always 4.");
  n("S17","S","critical","sim","A","P0",["ex"], core + ":849-850",
    "bltu and bgeu are swapped",
    "After the 33-bit subtract, alu_out_c is a borrow: it is 1 when rs1 &lt; rs2. The code treats it as the inverse.",
    "Every unsigned compare branches the wrong way, including pointer and size checks.",
    "BLTU: branch when alu_out_c. BGEU: branch when !alu_out_c.",
    "bltu 3,5 was not taken and bgeu 3,5 was taken.");
  n("S18","S","high","sim","A","P0",["wb"], core + ":951",
    "lhu sign-extends",
    "The LHU arm is a copy of the LH arm and replicates bit 15.",
    "Any uint16_t value of 0x8000 or more is loaded as a large 32-bit number.",
    "Fill the upper 16 bits with zero.",
    "lhu returned 0xFFFF8899 instead of a zero-extended halfword.");
  n("S19","S","high","sim","A","P0",["mem","ram"], "src/memory_wrapped.sv:62-84 · " + core + ":854-858",
    "Misaligned loads and stores fail silently",
    "The RAM wrapper computes rerror but nothing uses it. A misaligned load returns 0, and a misaligned store is written to the aligned word.",
    "Data is corrupted with no trap. Firmware also relies on this trap to emulate misaligned accesses.",
    "Check alignment in the core before the access starts, and raise causes 4 and 6 with mtval set.",
    "lw at offset 1 returned 0. sw of AABBCCDD at offset 2 overwrote the word at offset 0.");
  n("S20","S","low","sim","B","P1",["ram","rom"], "src/memory_wrapped.sv:100 · src/rom_wrapped.sv:37",
    "RAM and ROM repeat through their whole 256 MB window",
    "Only addr[31:28] is decoded and the upper offset bits are ignored.",
    "A stack overflow or stray pointer wraps around and corrupts valid data instead of faulting. RAM-size probing also gives wrong answers.",
    "Decode the full range when moving to the QEMU virt map, and return berror outside it.",
    "Data written at 0xF0000100 was read back at 0xF0004100.");
  n("S21","S","low","read","B","P6",["gpio"], "src/gpio_wrapped.sv:12, 30",
    "GPIO inputs are not synchronised to the clock",
    "Pin values go straight from IOBUF to the bus read data.",
    "A pin that changes near a clock edge can give an unstable read.",
    "Add a two-stage synchroniser per input.", "");

  n("L6","L","high","sim","A","P0",["id"], core + ":609, 641, 740, 843-852",
    "Many invalid instructions run as NOPs",
    "No trap is raised when the low two opcode bits are not 11 (including the all-zero word), for OP-IMM-32, for SYSTEM funct3 = 100, or for reserved branch, load and store funct3 values.",
    "Jumping into zeroed memory slides forward silently instead of trapping at once, which makes crashes very hard to trace.",
    "Set illegal_instruction by default and clear it only for encodings you decode.",
    "The all-zero word, 0x0000001B, 0x00004073 and 0x0000A063 all ran with no trap.");
  n("L7","L","high","sim","A","P3",["csr"], "src/rv_core/csr.sv:71, 133",
    "Accessing a CSR that does not exist does not trap",
    "Unknown CSRs read as 0 and ignore writes. Writes to read-only CSRs are ignored too.",
    "OpenSBI finds out which CSRs exist by trying them and catching the trap. Without it, it will believe that every feature is present.",
    "Output a 'known' flag from the CSR table and raise an illegal instruction when it is 0, or on a write to a read-only CSR.",
    "csrr from mscratch returned 0 and continued.");
  n("L8","L","high","sim","A","P0",["wb"], core + ":99, 128, 137",
    "ebreak always halts the core for the debugger",
    "dcsr.ebreakm is stored but never checked, so ebreak enters debug mode even when no debugger asked for it. The breakpoint exception (cause 3) does not exist.",
    "Linux uses ebreak for WARN and BUG. The first warning would stop the machine dead.",
    "Enter debug mode only if the ebreak bit for the current mode is set. Otherwise trap with cause 3.",
    "With dcsr at its reset value, ebreak halted the hart.");
  n("L9","L","medium","read","A","P0",["csr"], "src/rv_core/csr.sv:97-99, 113 · " + core + ":162-167, 239",
    "Smaller trap CSR errors",
    "mret does not set MPIE back to 1. mtvec accepts vectored mode but the core ignores it. The timer is ranked above the software interrupt, while the spec order is external, software, timer.",
    "These fail rv32mi tests and give firmware wrong answers when it probes mtvec.",
    "Fix along with S2 to S6, since the same lines change. Hardwire mtvec.mode to 0 if vectored mode is not wanted.", "");

  n("D1","D","critical","sim","A","P0",["id"], core + ":606",
    "Single-step does not run the instruction",
    "The step flag is attached to whatever enters IF/ID, including the filler NOP inserted while the fetch is still running. That NOP completes first and halts the core. The saved PC is then ibus.addr + 4, which looks like a normal step.",
    "GDB shows the PC moving while nothing happens, and it walks straight past jumps.",
    "Set step only for a real instruction: <code>dcsr.step &amp; ~bubble_instruction</code>. Then save next_pc (see S2).",
    "Stepping 'li x5,1' left x5 at 0, and the instruction that completed was 00000013 with PC 0. With the candidate fix, x5 changed and a jump was followed.");
  n("D2","D","critical","sim","A","P0",["rf","dm"], core + ":95, 981, 1003",
    "The debugger cannot read or write x0 to x31",
    "The core tests regno[15] to tell registers from CSRs. The debug spec numbers x0 to x31 as 0x1000 to 0x101F, which is bit 12. Register requests are therefore treated as CSR accesses.",
    "Register reads in GDB return 0 and writes are lost, with no error reported.",
    "Test regno[12], and return cmderr = 2 for ranges you do not support (D8).",
    "Wrote CAFE0005 to regno 0x1005: x5 stayed 0, read back 0, cmderr 0. With bit 12, it works.");
  n("D3","D","high","sim","B","WB",["clint","dm"], dm + ":358 · src/rv_core/clint.sv:32",
    "Looking at the timer from the debugger overwrites it",
    "The debug module drives ttype = WRITE whenever it is not reading, and the CLINT accepts a write on ss alone without checking bstart.",
    "Just setting the address register to mtimecmp changes it. After a read of mtime, the timer stands still.",
    "Covered by the Wishbone move: the CLINT writes only when CYC, STB and WE are all high.",
    "Setting only sbaddress0 = 0xE2004000 changed mtimecmp from 0 to 0x1234. After reading mtime it stayed at 466 for 50 clocks.");
  n("D4","D","high","sim","B","WB",["dm"], dm + ":223-224",
    "Debugger address auto-increment is wrong",
    "It always adds 4, even for the 8- and 16-bit accesses that are now advertised. It also fires on every cycle bdone is high, and GPIO and CLINT hold bdone high permanently.",
    "Byte and halfword block transfers skip data. Pointing at GPIO sends the address running.",
    "Add 1 &lt;&lt; sbaccess, once, when a transaction finishes.",
    "An 8-bit write moved the address by 4. With the address on GPIO and no access issued, it ran from 30000000 to 300000A0.");
  n("D5","D","medium","sim","B","WB",["dm"], dm + ":215-220, 332-344",
    "Unsupported and misaligned debugger access sizes are not reported",
    "BSBACCESSERROR exists, but no transition leads to it. Alignment (sberror = 3) is not checked.",
    "This is the unfinished 'invalid access size is errored' item in your README.",
    "In BIDLE, go to BSBACCESSERROR when sbaccess &gt; 2, and add an alignment error.",
    "A 64-bit request left sberror at 0.");
  n("D6","D","medium","read","B","WB",["dm"], dm + ":213, 229-232, 285",
    "sbbusyerror is never set",
    "The flag is cleared and tested but never set, so a request that arrives during a transaction is dropped without notice.",
    "This is harmless with today's fast RAM. With PSRAM, fast transfers could lose words. The 20-cycle timeout will also be too short there.",
    "Set sbbusyerror when sbdata0 or sbaddress0 is accessed while busy. Make the timeout a parameter.", "");
  n("D7","D","medium","sim","B","WB",["dbus","dm"], "src/interconnect/dbus_interconnect.sv:84",
    "The debugger can only reach memory while the core is halted",
    "The bus gives the debug module access only when halted is 1. While the core runs, requests time out.",
    "Live memory viewing fails, and the error looks like a broken bus.",
    "Add a small arbiter that serves the debug module when the core is idle. The page-table walker will need arbitration as well.",
    "A write while running returned sberror = 1 and did not reach memory.");
  n("D8","D","medium","sim","B","P0",["dm","csr"], dm + ":95-103",
    "Debugger access to registers that do not exist succeeds",
    "Only the size is checked, so floating-point registers and missing CSRs return 0 with cmderr = 0. postexec and aarpostincrement are ignored too.",
    "OpenOCD will report features that the core does not have.",
    "Return cmderr = 2 for unsupported registers and options.",
    "f0 (0x1020) and mscratch (0x340) both returned cmderr 0.");
  n("D9","D","medium","read","B","P0",["dm"], dtm + ":205-213",
    "JTAG 'busy' errors are never recorded",
    "The sticky-error condition is inverted: dmistat is updated only if it is already nonzero, and it starts at 0.",
    "At higher JTAG speeds, requests can be dropped while dtmcs reports no error.",
    "Update when <code>dmistat == NOERROR</code>, and ignore new requests until dmireset.", "");
  n("D10","D","low","read","B","P0",["dm"], dtm + ":31-36, 157-165",
    "The standard JTAG BYPASS code outputs 0",
    "JTAG requires the all-ones instruction to select BYPASS. Here 6'h3F shifts the bypass bit but TDO is forced to 0.",
    "Other devices on the same JTAG chain cannot be reached.",
    "Make the default TDO case output the bypass bit.", "");
  n("D11","D","medium","read","B","P6",["dm","clock"], dtm + ":82-87, 118-124",
    "The JTAG state crosses clock domains as separate bits",
    "A 4-bit state and other fields each go through their own two flip-flops, so the receiver can briefly see a mix of old and new. UPDATE_DR also lasts only one TCK, so it can be missed if TCK is close to or above the 3.375 MHz core clock.",
    "Occasional lost or phantom debugger commands on hardware, depending on speed.",
    "Create one toggle signal in the TCK domain when UPDATE_DR happens, synchronise only that, and keep the data stable.", "");

  n("B5","B","low","read","B","P0",["test"], "Makefile:10 · syn.tcl",
    "The top-level Yosys build cannot work",
    "It lists memory.sv, top.sv and other files in the repo root, where they do not exist, and leaves out src/soc.sv.",
    "There is no open-source check on area or syntax.",
    "Point it at src/, or delete it and keep only the Gowin flow.", "");
  n("B6","B","high","sim","B","P0",["test","rom"], "test/minimal_soc.ld · test/Makefile:76-81",
    "The new linker script breaks programs that boot from ROM",
    "Code is now linked at 0xF0000000 for GDB loading, but 'make simulate' still places the same image in the ROM at 0x20000000. Data addresses then point into the ROM window, which the D-bus cannot reach. The image step also keeps only .text and cuts it to 1 KB without a warning.",
    "Any simulated program with a global variable hangs.",
    "Keep two linker scripts, one for ROM boot and one for GDB loading. Fail the build if the image is too big.",
    "A program that loads one global variable computed address 0x20000014 and hung.");
  n("T6","T","high","sim","B","P0",["test"], "test/",
    "No random programs and no interrupt-timing tests",
    "The directed tests check single instructions, but S14, S15 and S16 depend on what is in the pipeline at the same moment.",
    "riscv-tests alone is unlikely to catch these three bugs.",
    "Run the kit in docs/linux_guide/repro on every change: random programs plus interrupt and halt sweeps.",
    "Random programs using every RV32I load, store, branch and ALU operation: 457 of 600 gave wrong results. With the candidate fixes: 0 of 600.");
  n("T7","T","medium","read","B","P0",["test","clock"], "test/top.sv:11-12",
    "The testbench has no clock divider",
    "clk is driven directly, so ndmreset never stops it as it does on the board.",
    "S12 cannot be seen in simulation.",
    "Add a simple CLKDIV model with its reset, and test a debugger reset.", "");

  const rank = { critical: 0, high: 1, medium: 2, low: 3 };
  S.sevRank = rank;
  S.bugs.sort((a, b) => rank[a.sev] - rank[b.sev]);
  S.bugCategories.splice(4, 0, { key: "D", label: "Debug", desc: "debug module and JTAG" });
  S.bugCategories.splice(1, 0, { key: "critical", label: "Critical", desc: "fix these first" }, { key: "new", label: "New", desc: "not in the original guide" });
})();
