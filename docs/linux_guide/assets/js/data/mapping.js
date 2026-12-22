/* ==========================================================================
   data/mapping.js — requirement-to-SoC comparison + target memory map
   ========================================================================== */

window.SOCG = window.SOCG || {};

SOCG.mapRows = [
  {
    area: "ISA",
    req: "RV32IMA + Zicsr + Zifencei",
    now: "RV32I plus partial Zicsr. fence is illegal (L1), A is absent (L3), and M-extension ops return 0 (O3).",
    status: "broken",
    path: "Add iterative M, A (Zalrsc + Zaamo), and fence/fence.i, then update misa (L5)."
  },
  {
    area: "Privilege",
    req: "M + S + U modes, sret/mret, medeleg/mideleg",
    now: "privilege is hardcoded to M (rv_core.sv:48) and sret is a NOP (L2).",
    status: "missing",
    path: "Full M/S/U privilege FSM with trap delegation."
  },
  {
    area: "Traps",
    req: "Precise mepc/sepc, mcause/scause, mtval/stval",
    now: "mepc stores a fetch address (S2), mcause is never written (S3), sync traps are MIE-gated (S4), mip is sticky (S5), mie is ignored (S6).",
    status: "broken",
    path: "Rewrite trap and interrupt entry/return."
  },
  {
    area: "CSRs",
    req: "mscratch, mtval, counters, S-mode CSRs, satp, PMP",
    now: "Only a fixed M-mode subset (mstatus, misa, mie, mtvec, mepc, mcause, mip + ID regs) and four debug CSRs exist (L4).",
    status: "partial",
    path: "Table-driven CSR file with 64-bit counters."
  },
  {
    area: "MMU",
    req: "Sv32 two-level PTW, 4 KB / 4 MB pages, 34-bit PA, A/D, sfence.vma",
    now: "None.",
    status: "missing",
    path: "New page-table walker plus a 4–8 entry TLB."
  },
  {
    area: "LSU",
    req: "lb/lbu/lh/lhu/sb/sh, byte enables, misaligned handling",
    now: "sb/sh clobber the word (S1) and lh reads the wrong half (S7).",
    status: "broken",
    path: "4-bit byte-enable bus plus LSU fixes."
  },
  {
    area: "Timer",
    req: "64-bit mtime/mtimecmp and msip at 0x0200_0000",
    now: "32-bit, mis-decoded, no msip, and mtimecmp resets to 0 (O9).",
    status: "broken",
    path: "Rewrite the 64-bit CLINT at the standard address."
  },
  {
    area: "Interrupts",
    req: "PLIC wired to irq_ext and the UART IRQ",
    now: "plic.sv is a stub and irq_ext is unconnected (S11).",
    status: "stub",
    path: "Minimal PLIC at 0x0C00_0000."
  },
  {
    area: "Console",
    req: "NS16550A subset at 0x1000_0000",
    now: "None.",
    status: "missing",
    path: "Add a minimal UART with the standard register file."
  },
  {
    area: "Memory",
    req: "At least 8 MB RAM, I$/D$, and a CDC bridge",
    now: "16 KB BRAM, uncached.",
    status: "missing",
    path: "Simulation: 16–64 MB. FPGA: PSRAM HS IP + 2–4 KB caches + async CDC."
  },
  {
    area: "Reset",
    req: "Async-assert / sync-deassert reset and a PLL",
    now: "ndmreset gates the divider (S12), the core runs at 3.375 MHz, and clk is unconstrained (B4).",
    status: "broken",
    path: "PLL + CDC bridge + reset synchronizers + SDC."
  },
  {
    area: "Software",
    req: "Boot ROM, OpenSBI fw_payload, DTB, Linux + initramfs",
    now: "Bare-metal assembly only.",
    status: "missing",
    path: "Build and validate in QEMU before touching RTL."
  }
];

SOCG.memMap = [
  { name: "Boot ROM", base: "0x0000_1000", size: "4 KB", note: "Reset vector. Loads fw_payload and jumps to 0x8000_0000." },
  { name: "CLINT", base: "0x0200_0000", size: "64 KB", note: "msip[0] at +0x0000, mtimecmp at +0x4000, mtime at +0xBFF8." },
  { name: "PLIC", base: "0x0C00_0000", size: "64 MB", note: "One context, 1–8 sources, priority and claim/complete." },
  { name: "UART", base: "0x1000_0000", size: "256 B", note: "NS16550A subset. reg-shift must match the device tree." },
  { name: "GPIO", base: "0x1000_1000", size: "256 B", note: "Optional LEDs and buttons, moved off 0x3000_0000." },
  { name: "Main RAM", base: "0x8000_0000", size: "16–64 MB sim / 8 MB PSRAM", note: "OpenSBI, kernel, initramfs, and DTB." }
];

SOCG.psram = [
  { offset: "0x8000_0000", name: "OpenSBI fw_payload", size: "~200 KB", cls: "fw" },
  { offset: "0x8008_0000", name: "Linux Image (stripped RV32)", size: "~3–4 MB", cls: "kernel" },
  { offset: "0x8050_0000", name: "initramfs (cpio.gz)", size: "< 1 MB", cls: "initrd" },
  { offset: "0x8070_0000", name: "Device Tree Blob", size: "small", cls: "dtb" },
  { offset: "0x807F_F000", name: "Top of 8 MB PSRAM", size: "—", cls: "free" }
];
