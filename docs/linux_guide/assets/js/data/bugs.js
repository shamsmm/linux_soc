/* ==========================================================================
   data/bugs.js — the 26 verified defects from LINUX_PLAN.md
   cat: S = RTL, L = ISA / Linux, O = other, B = build, T = test gap
   ========================================================================== */

window.SOCG = window.SOCG || {};

SOCG.bugCategories = [
  { key: "all", label: "All", desc: "every known defect" },
  { key: "S", label: "RTL", desc: "datapath and bus bugs" },
  { key: "L", label: "ISA / Linux", desc: "missing ISA and privilege features" },
  { key: "O", label: "Other", desc: "silent arithmetic and timer defects" },
  { key: "B", label: "Build", desc: "timing constraints" },
  { key: "T", label: "Test gaps", desc: "missing verification" }
];

SOCG.bugs = [
  {
    id: "S1", cat: "S", catLabel: "RTL", phase: "P0",
    nodes: ["ram"],
    loc: "src/memory_wrapped.sv:94-101",
    title: "sb/sh clobber the whole 32-bit word",
    what: "The BRAM write enable is word-wide (dbus.bstart && WRITE). There is no byte or halfword strobe, so a store writes all four bytes.",
    why: "Every C store to a char or short corrupts its three neighbours. Kernel data structures and driver buffers break almost immediately.",
    fix: "Carry a 4-bit byte-enable (wstrb) from the LSU through the bus and apply it to Gowin_DPB."
  },
  {
    id: "S2", cat: "S", catLabel: "RTL", phase: "P0",
    nodes: ["wb"],
    loc: "src/rv_core/rv_core.sv:146-150",
    title: "mepc/dpc capture the wrong PC",
    what: "pc_to_store is loaded from ibus.addr + 4 for sync_int, dbg step, and ebreak. ibus.addr is already a fetch address, so mepc/dpc end up at faulting PC + 8 instead of ma_wb.pc.",
    why: "mret returns to the wrong instruction, so traps, syscalls, and single-step all resume at the wrong place.",
    fix: "Store the faulting instruction PC in mepc/dpc for synchronous traps, ebreak, and step."
  },
  {
    id: "S3", cat: "S", catLabel: "RTL", phase: "P0",
    nodes: ["csr"],
    loc: "src/rv_core/rv_core.sv:143, 157-167 · src/rv_core/csr.sv:97-116",
    title: "mcause is never written on a trap",
    what: "mcause_to_store is computed in rv_core, but csr.sv has no input for it. Interrupt entry updates mepc and mstatus only; the sole path to mcause is an explicit CSR write.",
    why: "The handler reads mcause = 0 and cannot tell an ecall from an illegal instruction or a timer interrupt.",
    fix: "Add an mcause write port to csr.sv and latch mcause_to_store on trap or interrupt entry."
  },
  {
    id: "S4", cat: "S", catLabel: "RTL", phase: "P0",
    nodes: ["wb"],
    loc: "src/rv_core/rv_core.sv:152-157",
    title: "Synchronous traps gated by mstatus.MIE",
    what: "sync_int (ecall and illegal_instruction) is evaluated inside if (mstatus.MIE).",
    why: "The ISA requires synchronous exceptions to be taken regardless of MIE. With MIE = 0 the core silently continues past an ecall or an illegal instruction.",
    fix: "Move the synchronous-trap path outside the MIE gate and keep only interrupts gated."
  },
  {
    id: "S5", cat: "S", catLabel: "RTL", phase: "P0",
    nodes: ["csr"],
    loc: "src/rv_core/csr.sv:88-95",
    title: "mip is a sticky latch",
    what: "mip.MEIP, mip.MTIP, and mip.MSIP are OR-ed with the external inputs every cycle and never cleared.",
    why: "Once a timer or software interrupt fires, mip stays set forever and the core re-enters the handler in an endless storm.",
    fix: "Drive the mip bits combinationally from the level-sensitive IRQ inputs, or clear them when the source deasserts."
  },
  {
    id: "S6", cat: "S", catLabel: "RTL", phase: "P0",
    nodes: ["wb"],
    loc: "src/rv_core/rv_core.sv:136, 158-167",
    title: "Interrupt acceptance ignores mie.*",
    what: "async_int is formed from the pending sources without checking mie.MEIE, mie.MTIE, or mie.MSIE. Only the cause encoding looks at mie.",
    why: "A masked interrupt still sets interrupt = 1 and redirects the PC, often with cause 0.",
    fix: "Gate each pending bit with its matching mie enable before forming async_int."
  },
  {
    id: "S7", cat: "S", catLabel: "RTL", phase: "P0",
    nodes: ["ram"],
    loc: "src/memory_wrapped.sv:69-73",
    title: "Halfword reads select the wrong half",
    what: "The halfword path tests dbus.addr[0], which is always 0 for an aligned access, instead of dbus.addr[1], and its ternary branches are inverted (addr[0] ? lower : upper).",
    why: "lh and lhu always return bits [31:16], so every 16-bit load from an aligned address reads the wrong value.",
    fix: "Select on dbus.addr[1] and flip the branches for little-endian order: dbus.addr[1] ? {16'b0, douta[31:16]} : {16'b0, douta[15:0]}."
  },
  {
    id: "S8", cat: "S", catLabel: "RTL", phase: "P0",
    nodes: ["alu"],
    loc: "src/rv_core/alu.sv:39",
    title: "SRA/SRAI shift is unsigned",
    what: "The arithmetic-shift path uses in1 >>> in2 without $signed(in1).",
    why: "A right shift on a negative value fills with zeros instead of ones, which breaks signed division and sign extension.",
    fix: "Use $signed(in1) >>> shamt for SRA and SRAI."
  },
  {
    id: "S9", cat: "S", catLabel: "RTL", phase: "P0",
    nodes: ["alu"],
    loc: "src/rv_core/alu.sv:17",
    title: "Subtraction overflow uses the add formula",
    what: "overflow = (in1[31] == in2[31]) && (in1[31] != out[31]) is only valid for addition, but BLT and BGE use it after a subtract.",
    why: "Signed comparisons fail when the operands have different signs, including the INT_MIN edge cases.",
    fix: "For subtraction compute (in1[31] != in2[31]) && (in1[31] != out[31])."
  },
  {
    id: "S10", cat: "S", catLabel: "RTL", phase: "P0",
    nodes: ["alu"],
    loc: "src/rv_core/alu.sv:27, 31, 39",
    title: "Register shifts are not masked",
    what: "sll, srl, and sra use the full 32-bit in2 instead of in2[4:0].",
    why: "RV32I defines the shift amount as shamt[4:0]. Larger values must wrap modulo 32, but here they flush the result to zero.",
    fix: "Mask the register shift amount with in2[4:0]."
  },
  {
    id: "S11", cat: "S", catLabel: "RTL", phase: "P3",
    nodes: ["plic"],
    loc: "src/interconnect/plic.sv:1-7 · soc.sv:38",
    title: "PLIC is a stub and irq_ext is unconnected",
    what: "plic.sv is a single assign irq_ext = 1'b0, it is not instantiated in soc.sv, and core0.irq_ext is left at its default value.",
    why: "No external peripheral can ever interrupt the core, so a UART driver would have to poll or hang.",
    fix: "Implement priority, pending, enable, threshold, and claim/complete at 0x0C00_0000 and wire it to irq_ext."
  },
  {
    id: "S12", cat: "S", catLabel: "RTL", phase: "P0",
    nodes: ["clock"],
    loc: "src/top.sv:21-27 · soc.sv:64-66",
    title: "ndmreset gates the clock divider",
    what: "rst_n = !ndmreset & sysrst_n drives Gowin_CLKDIV.resetn, so a debug reset stops the clock that feeds the SoC.",
    why: "Asserting ndmreset freezes the core and the debug module instead of producing a clean reset.",
    fix: "Keep ndmreset out of the clock and reset path, and add per-domain async-assert / sync-deassert reset synchronizers."
  },
  {
    id: "S13", cat: "S", catLabel: "RTL", phase: "P0",
    nodes: ["ibus", "dbus"],
    loc: "src/interconnect/ibus_interconnect.sv:31-44 · src/interconnect/dbus_interconnect.sv:59-82, 113-137",
    title: "Unmapped accesses hang the bus forever",
    what: "The default case of both address decoders leaves bdone = 0 and berror = 0.",
    why: "Any stray pointer, probe, or unpopulated window (for example the PLIC window) deadlocks the CPU with no trap.",
    fix: "Assert berror or a timeout for unmapped addresses and turn it into a load/store access fault."
  },

  {
    id: "L1", cat: "L", catLabel: "ISA", phase: "P0",
    nodes: ["id"],
    loc: "src/rv_core/rv_core.sv:627",
    title: "fence and fence.i decode as illegal",
    what: "The MISC_MEM opcode is commented out of the decoder.",
    why: "Linux and OpenSBI execute fence and fence.i constantly for ordering and I-cache maintenance. An illegal trap here stops the boot.",
    fix: "Decode MISC_MEM as a NOP and flush the pipeline for fence.i."
  },
  {
    id: "L2", cat: "L", catLabel: "ISA", phase: "P3",
    nodes: ["id"],
    loc: "src/rv_core/rv_core.sv:748-749",
    title: "sret executes as a silent NOP",
    what: "The SRET case arm (imm = 12'b000100000010) is empty.",
    why: "Supervisor-mode trap return cannot work, and the instruction does not even trap as illegal while the core is M-only.",
    fix: "Trap as illegal until S-mode exists, then implement sret with sepc and sstatus restore in P3."
  },
  {
    id: "L3", cat: "L", catLabel: "ISA", phase: "P2",
    nodes: ["id"],
    loc: "src/rv_core/rv_core.sv:658",
    title: "No A extension (AMO, LR, SC)",
    what: "The AMO opcode is commented out and there is no reservation register.",
    why: "Spinlocks, refcounts, and futexes need atomics. Without them Linux cannot run safely even on a single hart.",
    fix: "Implement Zalrsc and Zaamo with a reservation that is invalidated by traps, returns, and intervening stores."
  },
  {
    id: "L4", cat: "L", catLabel: "ISA", phase: "P3",
    nodes: ["csr"],
    loc: "src/rv_core/csr.sv:55-72, 110-134",
    title: "CSR file has only a minimal M-mode subset",
    what: "The read/write muxes cover mstatus, misa, mie, mtvec, mepc, mcause, mip, the ID CSRs, and four debug CSRs. mscratch, mtval, medeleg, mideleg, mcounteren, scounteren, every S-mode CSR, and satp are missing.",
    why: "OpenSBI and Linux need delegation, trap values, counters, and satp to boot and to enable paging.",
    fix: "Replace the case statement with a table-driven CSR file covering M/S/U and 64-bit counters."
  },
  {
    id: "L5", cat: "L", catLabel: "ISA", phase: "P2",
    nodes: ["csr"],
    loc: "src/rv_core/csr.sv:50",
    title: "misa advertises RV32I only",
    what: "misa is a constant with only the I bit set.",
    why: "Firmware probes misa to decide which extensions and privilege modes are usable.",
    fix: "Advertise RV32IMA in P2 and RV32IMASU (0x4014_1101) in P3."
  },

  {
    id: "O3", cat: "O", catLabel: "Other", phase: "P0",
    nodes: ["alu"],
    loc: "src/rv_core/alu.sv:43-46",
    title: "M-extension ops silently return 0",
    what: "funct7 = 0000001 falls into the default case, which drives out = 0 without raising illegal_instruction.",
    why: "Software gets silently wrong arithmetic instead of a trap, which is far harder to debug.",
    fix: "Trap as illegal in P0, then implement iterative mul, div, and rem in P2."
  },
  {
    id: "O9", cat: "O", catLabel: "Other", phase: "P1",
    nodes: ["clint"],
    loc: "src/rv_core/clint.sv:9-40",
    title: "CLINT is 32-bit, mis-decoded, and fires at reset",
    what: "mtime and mtimecmp are 32-bit, irq_sw is tied to 0, decode compares addr[27:0] against 28'h2004000 / 28'h200BFF8 (ignoring addr[31:28], so under the 0xE window it only matches 0xE200_4000 / 0xE200_BFF8), and mtimecmp resets to 0.",
    why: "mtime >= mtimecmp is true immediately after reset, and Linux needs a 64-bit timebase at the standard address.",
    fix: "Rewrite a 64-bit CLINT at 0x0200_0000 with msip, mtimecmp reset to all ones, and the standard offsets."
  },

  {
    id: "B4", cat: "B", catLabel: "Build", phase: "P6",
    nodes: ["clock"],
    loc: "src/linux_soc.sdc:8",
    title: "Generated clock is not constrained",
    what: "Only tclk and sysclk have create_clock. The divider output clk is commented out and there are no CDC constraints.",
    why: "Once a PLL and the PSRAM clock domain are added, timing cannot be closed or verified.",
    fix: "Constrain the generated clock, the PSRAM clk_out domain, and all CDC paths in the SDC."
  },

  {
    id: "T1", cat: "T", catLabel: "Test", phase: "P0",
    nodes: ["test"],
    loc: "test/",
    title: "No automated riscv-tests runner",
    what: "There is no script that builds rv32ui-p-* and returns a pass or fail exit code.",
    why: "ALU, LSU, and trap regressions are only noticed by inspection.",
    fix: "Add a Verilator runner that executes the official rv32ui-p-* suite."
  },
  {
    id: "T2", cat: "T", catLabel: "Test", phase: "P0",
    nodes: ["test"],
    loc: "test/top.sv:28-39",
    title: "Assertions are reset-gated and only check bus selects",
    what: "Both properties fire only when !rst_n is true and merely check that a slave select (ss) is asserted during a transaction. The D-bus one is vacuous because bstart is 0 in reset; neither compares architectural state.",
    why: "Simulation passes while S1–S13 are still present.",
    fix: "Replace them with signature and commit-log checks from riscv-tests."
  },
  {
    id: "T3", cat: "T", catLabel: "Test", phase: "P0",
    nodes: ["test"],
    loc: "test/{memory,rom,gpio}_wrapped.sv vs src/",
    title: "Simulation and synthesis wrappers diverge",
    what: "test/ carries its own copies of memory_wrapped, rom_wrapped, and gpio_wrapped.",
    why: "A fix applied in src/ may not be exercised by the testbench, and vice versa.",
    fix: "Share one wrapper set between Verilator and Gowin."
  },
  {
    id: "T4", cat: "T", catLabel: "Test", phase: "P2",
    nodes: ["test"],
    loc: "test/",
    title: "No M/A/privilege coverage",
    what: "There are no rv32um-p, rv32ua-p, rv32mi-p, or rv32si-p runs.",
    why: "INT_MIN / -1, LR/SC invalidation, and mode switching will break Linux in ways unit tests should catch.",
    fix: "Gate P2 on 100% rv32um-p/rv32ua-p and P3 on 100% rv32mi-p/rv32si-p."
  },
  {
    id: "T5", cat: "T", catLabel: "Test", phase: "P4",
    nodes: ["test"],
    loc: "test/",
    title: "No Sv32 virtual-memory coverage",
    what: "There are no rv32ui-v, rv32um-v, or rv32ua-v runs and no QEMU or Spike diff.",
    why: "Megapage, A/D, and 34-bit physical-address bugs are very hard to diagnose from a Linux boot alone.",
    fix: "Gate P4 on a 100% *-v-* pass plus a commit-log diff against QEMU."
  }
];
