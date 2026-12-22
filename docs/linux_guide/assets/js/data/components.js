/* ==========================================================================
   data/components.js — diagram geometry + component explanations
   ========================================================================== */

window.SOCG = window.SOCG || {};

SOCG.viewBox = { w: 1060, h: 600 };

SOCG.zones = [
  {
    x: 12, y: 12, w: 1036, h: 576, rx: 16,
    label: "top.sv — FPGA top wrapper",
    sub: "GW1NR-LV9QN88PC6/I5 · Tang Nano 9K · 27 MHz oscillator",
    labelX: 28, labelY: 34
  },
  {
    x: 28, y: 132, w: 1004, h: 432, rx: 12, inner: true,
    label: "soc.sv — SoC fabric · CDC = REG",
    labelX: 604, labelY: 148
  }
];

/* kind: clk | test | board | ghost | core | stage | unit | bus | dev | stub | dbg */
SOCG.nodes = [
  {
    id: "clock", kind: "clk", x: 28, y: 56, w: 224, h: 64,
    title: "Clock & reset",
    sub: ["27 MHz → 3.375 MHz", "rst_n = !ndmreset & sysrst_n"]
  },
  {
    id: "test", kind: "test", x: 268, y: 56, w: 236, h: 64,
    title: "Verification",
    sub: ["test/top.sv", "no riscv-tests runner"]
  },
  {
    id: "board", kind: "board", x: 520, y: 56, w: 220, h: 64,
    title: "Board I/O",
    sub: ["8× GPIO · 32 Mbit flash", "JTAG: tclk tms tdi tdo trst"]
  },
  {
    id: "uart", kind: "ghost", x: 756, y: 56, w: 256, h: 64,
    title: "UART console",
    sub: ["NS16550A · 0x1000_0000", "earlycon + /bin/sh"],
    tag: "MISSING"
  },

  {
    id: "core", kind: "core", x: 28, y: 156, w: 560, h: 242,
    title: "rv_core — RV32I five-stage pipeline",
    sub: ["privilege = M · INITIAL_PC = 0x2000_0000"],
    hint: "click a stage or unit to inspect it"
  },
  {
    id: "if", kind: "stage", x: 40, y: 212, w: 96, h: 78,
    title: "IF", sub: ["Fetch", "PC → ibus"]
  },
  {
    id: "id", kind: "stage", x: 150, y: 212, w: 96, h: 78,
    title: "ID", sub: ["Decode", "RF + control"]
  },
  {
    id: "ex", kind: "stage", x: 260, y: 212, w: 96, h: 78,
    title: "EX", sub: ["Execute", "ALU · branch"]
  },
  {
    id: "mem", kind: "stage", x: 370, y: 212, w: 96, h: 78,
    title: "MEM", sub: ["Memory", "dbus · CSR"]
  },
  {
    id: "wb", kind: "stage", x: 480, y: 212, w: 96, h: 78,
    title: "WB", sub: ["Writeback", "trap · PC"]
  },
  {
    id: "rf", kind: "unit", x: 40, y: 312, w: 124, h: 64,
    title: "Register file", sub: ["32 × 32-bit · 2R1W"]
  },
  {
    id: "fwd", kind: "unit", x: 176, y: 312, w: 124, h: 64,
    title: "Forwarding", sub: ["EX/MA · MA/WB"]
  },
  {
    id: "alu", kind: "unit", x: 312, y: 312, w: 124, h: 64,
    title: "ALU", sub: ["RV32I ops · flags"]
  },
  {
    id: "csr", kind: "unit", x: 448, y: 312, w: 128, h: 64,
    title: "CSR file", sub: ["minimal M · 4 debug"]
  },

  {
    id: "ibus", kind: "bus", x: 604, y: 156, w: 192, h: 64,
    title: "I-bus crossbar",
    sub: ["0x2 → ROM · 0xF → RAM"]
  },
  {
    id: "dbus", kind: "bus", x: 604, y: 236, w: 192, h: 76,
    title: "D-bus crossbar",
    sub: ["0x3 GPIO · 0xD PLIC", "0xE CLINT · 0xF RAM"]
  },
  {
    id: "dm", kind: "dbg", x: 604, y: 336, w: 192, h: 104,
    title: "JTAG DTM + DM",
    sub: ["halt · step · ndmreset", "D-bus master while halted", "tck tms tdi tdo trst"]
  },

  {
    id: "rom", kind: "dev", x: 820, y: 156, w: 192, h: 58,
    title: "Boot ROM", sub: ["4 KB · 0x2000_0000"]
  },
  {
    id: "ram", kind: "dev", x: 820, y: 224, w: 192, h: 58,
    title: "BRAM", sub: ["16 KB · 0xF000_0000"]
  },
  {
    id: "gpio", kind: "dev", x: 820, y: 292, w: 192, h: 58,
    title: "GPIO", sub: ["8-bit · 0x3000_0000"]
  },
  {
    id: "clint", kind: "dev", x: 820, y: 360, w: 192, h: 58,
    title: "CLINT", sub: ["32-bit · 0xE000_0000"]
  },
  {
    id: "plic", kind: "stub", x: 820, y: 428, w: 192, h: 58,
    title: "PLIC (stub)", sub: ["irq_ext = 1'b0"],
    tag: "STUB"
  }
];

/* Bus links. marker: ibus | dbus | dbg | irq | fwd */
SOCG.links = [
  { d: "M140,120 V143 H310 V156", cls: "link-ibus", marker: "ibus", arrow: true },

  { d: "M588,188 H604", cls: "link-ibus", marker: "ibus", arrow: true },
  { d: "M588,274 H604", cls: "link-dbus", marker: "dbus", arrow: true },

  { d: "M796,188 H800", cls: "link-ibus" },
  { d: "M800,185 V253", cls: "link-ibus" },
  { d: "M800,185 H820", cls: "link-ibus", marker: "ibus", arrow: true },
  { d: "M800,253 H820", cls: "link-ibus", marker: "ibus", arrow: true },

  { d: "M796,274 H810", cls: "link-dbus" },
  { d: "M810,263 V457", cls: "link-dbus" },
  { d: "M810,263 H820", cls: "link-dbus", marker: "dbus", arrow: true },
  { d: "M810,321 H820", cls: "link-dbus", marker: "dbus", arrow: true },
  { d: "M810,389 H820", cls: "link-dbus", marker: "dbus", arrow: true },
  { d: "M810,457 H820", cls: "link-dbus", marker: "dbus", arrow: true },

  { d: "M1012,389 H1024", cls: "link-irq" },
  { d: "M1012,457 H1024", cls: "link-irq" },
  { d: "M1024,389 V520 H300 V398", cls: "link-irq", marker: "irq", arrow: true },

  { d: "M700,336 V312", cls: "link-dbg", marker: "dbg", arrow: true },
  { d: "M588,380 H604", cls: "link-dbg", marker: "dbg", arrow: true },

  { d: "M528,290 V302 H238 V312", cls: "link-fwd", marker: "fwd", arrow: true }
];

SOCG.junctions = [
  { x: 800, y: 185, c: "i" },
  { x: 800, y: 253, c: "i" },
  { x: 810, y: 263, c: "d" },
  { x: 810, y: 321, c: "d" },
  { x: 810, y: 389, c: "d" },
  { x: 810, y: 457, c: "d" },
  { x: 1024, y: 457, c: "irq" }
];

SOCG.linkLabels = [
  { x: 318, y: 150, text: "clk · rst_n", cls: "" },
  { x: 250, y: 299, text: "forwarding", cls: "fwd" },
  { x: 620, y: 512, text: "irq_timer · irq_sw=0 · irq_ext unwired", cls: "irq" }
];

/* Component explanations shown in the inspector. */
SOCG.components = {
  clock: {
    title: "Clock & reset",
    file: "src/top.sv:17-27",
    role: "Derives the SoC clock from the 27 MHz oscillator and combines board reset with the debug reset request.",
    how: "Gowin_CLKDIV (DIV_MODE = 8) divides 27 MHz down to 3.375 MHz. rst_n = !ndmreset & sysrst_n drives both the divider reset and the SoC.",
    limit: "No PLL and no per-domain reset synchronizer. ndmreset stalls the divider clock (S12) and the generated clock has no timing constraint (B4)."
  },
  test: {
    title: "Verification suite",
    file: "test/top.sv",
    role: "Simulation harness for the core, debug module, buses, and peripherals.",
    how: "Drives clock, reset, and JTAG, exercises IDCODE, halt, and DMI data0 transfers, and runs two bus-selection assertions.",
    limit: "Both assertions are gated on !rst_n and check only a slave select, never architectural state. There is no automated riscv-tests runner, so regressions pass unnoticed (T1–T5)."
  },
  board: {
    title: "Board I/O",
    file: "src/linux_soc.cst",
    role: "Physical pins of the Tang Nano 9K board.",
    how: "27 MHz oscillator, 8-bit GPIO header, five debug/reset pins (tclk, tms, tdi, tdo_tristate, trst), and a 32 Mbit SPI flash on the board.",
    limit: "The SPI flash is not used by any boot loader yet, and GPIO has no interrupt support."
  },
  uart: {
    title: "UART console — missing",
    file: "target: src/uart.sv",
    role: "NS16550A-compatible serial console, required by Linux earlycon and the 8250 driver.",
    how: "Target register set: THR/RBR, IER, IIR/FCR, LCR, LSR, and the divisor latch at 0x1000_0000, with reg-shift matching the device tree.",
    limit: "Does not exist today. Without it there is no boot log and no shell, which makes every later failure blind."
  },
  core: {
    title: "rv_core — RV32I pipeline",
    file: "src/rv_core/rv_core.sv",
    role: "Five-stage in-order core with separate I-bus and D-bus masters and JTAG debug hooks.",
    how: "IF/ID/EX/MEM/WB with forwarding, a multicycle fallback around SYSTEM and illegal instructions, and a debug halt FSM.",
    limit: "Hardcoded M-mode, no M or A extensions, no MMU, broken trap semantics (S2–S6), and SRET is a NOP (L2)."
  },
  if: {
    title: "IF — instruction fetch",
    file: "rv_core.sv:180-258",
    role: "Fetches the next 32-bit instruction from the I-bus and loads the IF/ID register.",
    how: "ibus.addr holds the PC. Redirects come from mepc, dpc, mtvec, or the branch target in ma_wb.next_pc; bubbles are injected while the pipeline is stalled.",
    limit: "No I-cache and no branch prediction. An unmapped fetch address hangs instead of raising a bus error (S13)."
  },
  id: {
    title: "ID — decode and register read",
    file: "rv_core.sv:590-767",
    role: "Decodes the opcode, reads rs1/rs2, and produces control signals for the rest of the pipeline.",
    how: "Populates the IF/ID control fields and sets the ecall, ebreak, mret, wfi, and illegal_instruction flags.",
    limit: "MISC_MEM (fence/fence.i) is not decoded (L1), AMO is not decoded (L3), and SRET falls through as a NOP (L2)."
  },
  ex: {
    title: "EX — execute and address",
    file: "rv_core.sv:805-860",
    role: "Runs the ALU, resolves branches, and computes load/store effective addresses.",
    how: "Branch outcomes use the ALU zero, negative, overflow, and carry flags. LOAD/STORE addresses are formed from rs1 plus the immediate.",
    limit: "Inherits the ALU bugs (S8–S10) and has no multiplier or divider at all (O3)."
  },
  mem: {
    title: "MEM — memory and CSR access",
    file: "rv_core.sv:196-220, 545-552, 864-932",
    role: "Drives the D-bus FSM, captures read data, and computes the next PC and CSR write data.",
    how: "The D-bus walks IDLE → START → DELAY/ONGOING; bubble_ma_wb holds the pipeline while a transaction is outstanding.",
    limit: "No byte enables (S1), no atomic read-modify-write (L3), and no misaligned or bus-error exception (S13)."
  },
  wb: {
    title: "WB — writeback and trap",
    file: "rv_core.sv:140-170, 935-962",
    role: "Writes results to the register file and decides whether a trap or interrupt is taken.",
    how: "Sub-word loads are sign/zero-extended here. mret and interrupt returns redirect the PC on the next cycle.",
    limit: "Synchronous traps are wrongly gated by MIE (S4), mcause is never written (S3), and mepc captures a fetch address instead of the faulting PC (S2)."
  },
  rf: {
    title: "Register file",
    file: "rv_core.sv:971-987",
    role: "32 × 32-bit integer registers shared by every pipeline stage.",
    how: "Two read ports are driven by IF/ID and one write port by WB. The debug module can read and write it while the hart is halted.",
    limit: "Correct for RV32I. It must stay coherent once precise traps and page faults are added."
  },
  fwd: {
    title: "Forwarding and hazards",
    file: "rv_core.sv:456-539",
    role: "Bypasses results to avoid stalls and inserts bubbles when a hazard cannot be resolved.",
    how: "Forwards from EX/MA (ALU ops only) and MA/WB, and forces the pipeline to drain around SYSTEM instructions.",
    limit: "The conservative multicycle fallback costs cycles and must be reworked once S-mode traps and page faults exist."
  },
  alu: {
    title: "ALU",
    file: "src/rv_core/alu.sv",
    role: "Combinational arithmetic, logic, shift, and comparison unit.",
    how: "ADD/SUB, SLL/SRL/SRA, SLT/SLTU, XOR/OR/AND, plus carry, negative, zero, and overflow flags.",
    limit: "SRA is unsigned (S8), subtraction overflow is wrong (S9), shifts are unmasked (S10), and M-extension ops return 0 (O3)."
  },
  csr: {
    title: "CSR file",
    file: "src/rv_core/csr.sv",
    role: "Holds the decoded machine-mode and debug control/status registers.",
    how: "A fixed read mux for mstatus, misa, mie, mtvec, mepc, mcause, mip, the ID CSRs, and dcsr/dpc/dscratch0/dscratch1, with interrupt entry and return sequencing.",
    limit: "mip is sticky (S5), mcause has no trap write port (S3), only a minimal M-mode CSR subset exists (L4), and misa advertises RV32I only (L5)."
  },
  ibus: {
    title: "I-bus crossbar",
    file: "src/interconnect/ibus_interconnect.sv",
    role: "Routes instruction fetches to the ROM or the BRAM by address.",
    how: "Decodes addr[31:28]: 0x2 selects the ROM and 0xF selects the BRAM. Every request is granted immediately.",
    limit: "Non-standard map, and unmapped addresses hang the core because bdone and berror are never asserted (S13)."
  },
  dbus: {
    title: "D-bus crossbar",
    file: "src/interconnect/dbus_interconnect.sv",
    role: "Two-master crossbar between the core (or the debug module) and RAM plus MMIO.",
    how: "addr[31:28] selects GPIO (0x3), the PLIC bus interface (0xD), CLINT (0xE), or BRAM (0xF). The debug master takes over while the hart is halted.",
    limit: "The 0xD PLIC slave has no module instance, there is no UART window, the map is not QEMU-compatible, and unmapped accesses hang instead of raising a bus error (S11, S13)."
  },
  rom: {
    title: "Boot ROM",
    file: "src/rom_wrapped.sv",
    role: "4 KB read-only memory holding the reset vector.",
    how: "A two-state FSM returns one word per access. The ROM is mapped at 0x2000_0000 on the I-bus only.",
    limit: "Must move to 0x0000_1000 and gain a loader that copies fw_payload into PSRAM before jumping to 0x8000_0000."
  },
  ram: {
    title: "BRAM memory",
    file: "src/memory_wrapped.sv",
    role: "16 KB dual-port BRAM shared by the I-bus and the D-bus.",
    how: "Gowin_DPB with one read-only port and one read/write port, plus combinational byte and halfword extraction.",
    limit: "Roughly 500× too small for Linux. Sub-word stores clobber whole words (S1) and halfword reads select the wrong half (S7)."
  },
  gpio: {
    title: "GPIO",
    file: "src/gpio_wrapped.sv",
    role: "8-bit bidirectional GPIO with four memory-mapped registers.",
    how: "input_val, input_en, output_en, and output_val at 0x3000_0000. IOBUF primitives drive the package pins.",
    limit: "No interrupt support, and the block must move to 0x1000_1000 for the QEMU-compatible map."
  },
  clint: {
    title: "CLINT / timer",
    file: "src/rv_core/clint.sv",
    role: "Core-local timer and software interrupt source.",
    how: "Drives irq_timer and irq_sw into the core. Decode compares bus.addr[27:0] against 28'h2004000 (mtimecmp) and 28'h200BFF8 (mtime), ignoring the upper address nibble.",
    limit: "32-bit only, irq_sw is tied to 0, and the 0xE D-bus window only matches 0xE200_4000 / 0xE200_BFF8. mtimecmp resets to 0, so irq_timer fires immediately (O9)."
  },
  plic: {
    title: "PLIC — stub",
    file: "src/interconnect/plic.sv",
    role: "Platform-level interrupt controller for external devices.",
    how: "The entire module is a single assign irq_ext = 1'b0. No plic instance exists in soc.sv (only a dangling bus interface).",
    limit: "core0.irq_ext is left unconnected, so the UART and every other peripheral are unable to interrupt (S11)."
  },
  dm: {
    title: "JTAG DTM + debug module",
    file: "src/soc.sv:57-66",
    role: "External debug transport and debug module on the JTAG pins.",
    how: "dtm_jtag bridges tclk/tms/tdi/tdo to DMI. The DM exposes abstract registers, a D-bus master while halted, and ndmreset.",
    limit: "ndmreset feeds the top-level reset and stalls the divider clock (S12). This block may be stripped first if LUTs saturate."
  }
};
