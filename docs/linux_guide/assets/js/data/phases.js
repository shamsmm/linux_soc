/* ==========================================================================
   data/phases.js — phased bring-up roadmap from LINUX_PLAN.md
   ========================================================================== */

window.SOCG = window.SOCG || {};

SOCG.phases = [
  {
    id: "P0",
    name: "Wave 1: fix today's bugs and add riscv-tests",
    parallel: false,
    what: "Fix the known defects in the pipeline, ALU, trap path, CSR file, debugger and reset, and stand up an automated Verilator runner for the official rv32ui-p-* suite.",
    why: "Every later phase builds on these primitives. Adding M, A, S-mode, and Sv32 on top of clobbered stores, unmasked shifts, and a missing mcause write makes every failure impossible to attribute.",
    files: [
      "src/rv_core/alu.sv (S8, S9, S10, O3)",
      "src/rv_core/rv_core.sv (S14–S19, L6, L8, D1, D2)",
      "src/dm.sv, src/dtm_jtag.sv (D8–D10)",
      "src/rv_core/rv_core.sv (S2, S3, S4, S6, L1, L2)",
      "src/rv_core/csr.sv (S3, S5)",
      "src/top.sv (S12)",
      "test/ — unified wrappers, riscv-tests runner, random and timing tests (T1–T3, T6, T7, B6)"
    ],
    exit: "rv32ui-p-* passes in Verilator, with a non-zero exit code on failure, except the byte and halfword memory tests that need the WB phase (S1, S7). Word-only random programs and the interrupt and halt sweeps show 0 failures."
  },
  {
    id: "WB",
    name: "Wave 2: move every bus to Wishbone B4, fixing the bus bugs",
    parallel: false,
    what: "Replace master_bus_if and slave_bus_if with one Wishbone B4 classic interface for fetch, load/store, the debug module and all slaves. The core fixes from Wave 1 are already in. Lane B converts the interconnect and slaves behind small temporary adapters. Lane A then gives the core native ports and the adapters are deleted.",
    why: "S1, S7, S13 and D3 to D7 are bus problems, so fixing them on the old bus would be wasted work. The adapters keep the core testable at every step and let both lanes work at once. Everything added from P1 onward is then written for Wishbone only.",
    files: [
      "src/rv_core/bus_if.sv, bus_if_types_pkg.sv (new interface)",
      "src/rv_core/rv_core.sv (fetch and load/store masters)",
      "src/interconnect/*.sv (decode, arbiter, ERR for unmapped, S13, D7)",
      "src/memory_wrapped.sv (SEL to byte enables, regenerated Gowin RAM, S1, S7)",
      "src/rom_wrapped.sv, src/gpio_wrapped.sv, src/rv_core/clint.sv (D3)",
      "src/dm.sv (debug master, D4–D6)",
      "test/ (same slaves as src/, T3, plus Wishbone protocol assertions)"
    ],
    exit: "No old bus signals remain. Assertions on every port confirm that requests stay stable until ACK or ERR, and that every access ends. rv32ui-p-* passes 100%. The repro kit gives 0 failures with random slave wait states added. Area is measured before and after."
  },
  {
    id: "P1",
    name: "QEMU virt memory map, 64-bit CLINT, UART, large sim RAM",
    parallel: false,
    what: "Move every peripheral to the QEMU virt addresses, attach 16–64 MB of behavioural RAM at 0x8000_0000, rewrite the CLINT as a 64-bit timer with msip, and add a minimal NS16550A UART.",
    why: "Serial output makes every later bug visible, realistic RAM makes Linux possible, and matching QEMU means the same binaries run in simulation and on the board.",
    files: [
      "src/interconnect/dbus_interconnect.sv, ibus_interconnect.sv",
      "src/rv_core/clint.sv (O9)",
      "new src/uart.sv",
      "Verilator behavioural RAM model"
    ],
    exit: "Bare-metal C runs from 0x8000_0000, prints over the simulated UART, and takes a 64-bit CLINT timer interrupt."
  },
  {
    id: "P2",
    name: "M and A extensions (RV32IMA)",
    parallel: false,
    what: "Add an iterative multi-cycle multiplier and divider (including INT_MIN / -1 and divide-by-zero) and Zalrsc/Zaamo atomics with a single-hart reservation that is invalidated by traps, returns, and intervening stores.",
    why: "Iterative math conserves the 8,640 LUT4 budget, and atomics are a hard prerequisite for Linux locking primitives.",
    files: [
      "src/rv_core/alu.sv or new mdu.sv",
      "src/rv_core/rv_core.sv (AMO FSM, reservation register)",
      "src/rv_core/csr.sv (misa, L5)"
    ],
    exit: "100% of rv32um-p-* and rv32ua-p-* passes."
  },
  {
    id: "P3",
    name: "M/S/U privilege, counters, and the PLIC",
    parallel: false,
    what: "Replace the hardcoded M mode with an M/S/U FSM, implement full mret and sret, medeleg/mideleg, mtval/stval, 64-bit counters, the S-mode CSR set, and a minimal PLIC wired to the UART interrupt.",
    why: "OpenSBI boots in M-mode and hands off to S-mode Linux, so this phase is the first end-to-end proof that privilege, CSRs, traps, and interrupts work together.",
    files: [
      "src/rv_core/rv_core.sv (privilege FSM, ecall causes 8/9/11)",
      "src/rv_core/csr.sv (M/S/U table, counters, misa = 0x4014_1101)",
      "src/interconnect/plic.sv (0x0C00_0000)",
      "src/soc.sv (wire irq_ext, S11)"
    ],
    exit: "rv32mi-p-* and rv32si-p-* pass, and OpenSBI prints its banner on the simulated UART."
  },
  {
    id: "P4",
    name: "Sv32 MMU, TLB, and sfence.vma",
    parallel: false,
    what: "Implement a two-level hardware page-table walker for both buses, the 34-bit physical-address check, 4 KB pages and 4 MB megapages, software A/D faulting, SUM/MXR/MPRV, a 4–8 entry TLB, and sfence.vma.",
    why: "Sv32 is mandatory for MMU Linux. Testing against the *-v-* suites and a QEMU commit-log diff catches translation bugs long before a kernel boot.",
    files: [
      "new src/rv_core/ptw.sv, tlb.sv",
      "src/rv_core/rv_core.sv (translation, page faults 12/13/15)",
      "src/rv_core/csr.sv (satp, stval)"
    ],
    exit: "100% of rv32ui-v-*, rv32um-v-*, and rv32ua-v-* passes."
  },
  {
    id: "P5",
    name: "Boot Linux in Verilator (QEMU-validated first)",
    parallel: false,
    what: "Write a minimal device tree, build OpenSBI fw_payload with a lowered FW_PAYLOAD_OFFSET, a stripped RV32 kernel, and a BusyBox initramfs under 1 MB. Boot the exact same images in QEMU first, then preload them into Verilator RAM.",
    why: "QEMU separates software and device-tree mistakes from RTL bugs at a fraction of the debug cost.",
    files: [
      "board.dts",
      "OpenSBI fw_payload.bin",
      "Linux Image + BusyBox cpio.gz"
    ],
    exit: "An interactive /bin/sh over the simulated UART: uname -a, ls, cat /proc/cpuinfo, cat /proc/interrupts."
  },
  {
    id: "P6",
    name: "FPGA port to the Tang Nano 9K",
    parallel: false,
    what: "Integrate the Gowin PSRAM HS IP for the 8 MB die at 0x8000_0000, add 2–4 KB direct-mapped BSRAM I$ and D$, an asynchronous CDC bridge between the CPU and PSRAM clock domains, per-domain reset synchronizers, real SDC constraints, and a 4 KB boot loader.",
    why: "Uncached PSRAM at 15–25 cycles per burst cannot boot Linux. This is also where the LUT and BSRAM budget is finally spent, so synthesis checks run in parallel from P1 onward.",
    files: [
      "src/top.sv",
      "src/linux_soc.sdc (B4)",
      "PSRAM HS IP + I$/D$ + async CDC",
      "src/rom_wrapped.sv (loader)"
    ],
    exit: "A Linux shell over the physical UART on the Tang Nano 9K."
  },
  {
    id: "TRACK",
    name: "Parallel: Gowin synthesis and area checks",
    parallel: true,
    what: "Run a quick synthesis targeting GW1NR-LV9QN88PC6/I5 after every milestone from P1 onward and track LUT4, FF, and BSRAM growth.",
    why: "The ceiling is 8,640 LUT4, 6,480 FF, 26 BSRAM, and the 8 MB PSRAM interface. Discovering a LUT overflow at P6 would force a redesign; catching it at P3 lets you strip the JTAG debug module or shrink caches early.",
    files: [
      "linux_soc.gprj",
      "src/linux_soc.sdc",
      "Gowin synthesis reports"
    ],
    exit: "Every milestone stays under 8,640 LUT4 / 6,480 FF / 26 BSRAM with timing met."
  }
];
