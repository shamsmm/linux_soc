/* ==========================================================================
   data/fundamentals.js — core RV32 Linux & SoC concepts at three depths
   Classic offline script: zero external URLs.
   ========================================================================== */

window.SOCG = window.SOCG || {};

SOCG.fundamentals = {
  modes: [
    {
      id: "simple",
      label: "Simple",
      desc: "Plain-English intuition"
    },
    {
      id: "detailed",
      label: "Detailed",
      desc: "How hardware implements it"
    },
    {
      id: "master",
      label: "Master",
      desc: "RISC-V spec & Linux edge cases"
    }
  ],

  topics: [
    {
      id: "privilege",
      num: "01",
      kicker: "Privilege",
      title: "Privilege Modes (M, S, U)",
      simple: "Think of privilege modes like concentric security rings in a building. Regular apps live in the outer ring (U-mode, User) where they can only touch their own desk. The Linux kernel sits in the middle ring (S-mode, Supervisor) with the keys to manage memory, schedule programs, and talk to devices. OpenSBI firmware sits in the innermost vault (M-mode, Machine) with direct control over the raw silicon. Right now our SoC only has the innermost vault, which means there is no safe ring to run Linux or isolated apps.",
      detailed: "The CPU core keeps a 2-bit privilege state register (M = 11, S = 01, U = 00; 10 is reserved). Every instruction fetch, CSR read/write, and special instruction checks this state before executing. On our Tang Nano 9K target, OpenSBI runs in M-mode to handle boot, timers, and raw hardware quirks; Linux runs in S-mode to own virtual memory (satp) and drivers; BusyBox and user processes run in U-mode and ask the kernel for services with ecall. Moving down a ring happens via mret or sret; moving up happens only on a trap. Our current core hardcodes M-mode and ignores sret as a NOP, so both the privilege FSM and trap-return logic must be built before OpenSBI can hand off to Linux.",
      master: "On RV32, mstatus.MPP (2 bits) saves the previous mode on an M-mode trap and mstatus.SPP (1 bit) saves S or U on an S-mode trap; mret restores privilege from MPP and sets MPP back to the lowest supported mode (U), while sret restores from SPP and sets SPP to U. Executing mret outside M-mode, sret in U-mode (or in S-mode with mstatus.TSR = 1), or touching an M-mode CSR from S/U must raise an Illegal Instruction exception (cause 2). ecall encodes its cause by originating mode: U = 8, S = 9, M = 11. mstatus.MPRV lets M-mode perform loads/stores as if at MPP privilege (never affecting instruction fetches). For RV32IMASU, misa must read 0x4014_1101 (MXL = 1 plus A, I, M, S, U). Note the nuance: mainline Linux 2025/2026 (e.g. 6.6 / 6.18 LTS) does support RV32 nommu in M-mode only (CONFIG_MMU=n, CONFIG_RISCV_M_MODE=y) using elf2flt/FDPIC without fork() or isolation, which we keep strictly as a fallback if 8 MB proves too tight for MMU Linux.",
      bullets: [
        "M-mode (11): OpenSBI firmware — owns raw silicon, reset, PMP, and SBI runtime calls.",
        "S-mode (01): Linux kernel — owns Sv32 page tables, scheduling, and device drivers.",
        "U-mode (00): User apps — isolated processes that invoke Linux via ecall.",
        "M-mode-only blocks mainline MMU Linux because there is no safe S/U boundary or satp handoff.",
        "Current gap: privilege is hardcoded to M (rv_core.sv:48) and sret is treated as a NOP (L2)."
      ],
      qa: [
        {
          q: "Why not just run Linux directly in M-mode on our FPGA?",
          a: "Standard MMU Linux assumes OpenSBI sits beneath it in M-mode and hands control down to S-mode via mret. While RV32 nommu Linux can run in M-mode as a fallback, it drops fork() and memory protection, so any buggy app can crash the whole board."
        },
        {
          q: "How does an app in U-mode safely read a file or print to UART?",
          a: "It executes ecall, which traps up to Linux in S-mode (cause 8). Linux checks permissions, performs the work (or asks OpenSBI via another ecall from S-mode, cause 9), and returns to U-mode with sret."
        },
        {
          q: "What stops a user program from switching itself into M-mode?",
          a: "The hardware rejects privileged CSR accesses and mret whenever the current privilege bits are too low, raising an Illegal Instruction trap (cause 2) instead of changing state."
        }
      ]
    },
    {
      id: "csrs",
      num: "02",
      kicker: "CSRs",
      title: "Control & Status Registers (CSRs)",
      simple: "General-purpose registers (x0–x31) are the CPU's scratchpad for numbers, text, and pointers (with x0 permanently wired to zero). Control and Status Registers (CSRs) are the CPU's dashboard dials and switches. They do not hold everyday math values — instead, they tell the CPU where to jump on an error, whether interrupts are turned on, which features the chip supports, and where the virtual-memory map lives.",
      detailed: "CSRs live in a separate 12-bit address space (4,096 slots, 0x000–0xFFF) accessed only by Zicsr instructions: csrrw (atomic swap/write), csrrs (read then set bits), and csrrc (read then clear bits), plus immediate variants (csrrwi, csrrsi, csrrci). Key CSRs drive bring-up: mstatus (global interrupt enable MIE/MPIE, MPP/SPP, SUM/MXR/MPRV), misa (XLEN and extension letters), mtvec (trap handler base and Direct/Vectored mode), mepc (saved instruction address), mcause (interrupt flag + reason code), mtval (faulting address or bad opcode), mie/mip (per-source interrupt enable and pending flags), and S-mode satp (paging enable, ASID, and root page-table PPN). Linux adds S-mode mirrors (sstatus, stvec, sepc, scause, stval, sie/sip, sscratch) plus 64-bit counters (time, cycle, instret and their upper h halves).",
      master: "CSR address bits [11:10] = 11 mark read-only registers; bits [9:8] encode the minimum privilege level (00 = U, 01 = S, 11 = M). Zicsr side-effect suppression matters: csrrs/csrrc with rs1 = x0 (or immediate 0) MUST NOT perform a write, so reading a read-only CSR via csrrs does not trap; csrrw with rd = x0 skips the read side effect. sstatus, sie, and sip are restricted views (masked aliases) of mstatus, mie, and mip rather than independent copies. mtvec[1:0] selects Direct mode (0: all traps jump to BASE) or Vectored mode (1: async interrupts jump to BASE + 4 × cause, while sync exceptions always go to BASE). Hardware fields follow WARL/WLRL rules — e.g. mepc[1:0] = 0 when C is unimplemented. Note mcounteren/scounteren gate S/U reads of cycle, time, and instret (or rdtime can trap for OpenSBI emulation). Our current SoC exposes only 8 M-mode CSRs plus debug CSRs (L4), so a table-driven CSR file is required.",
      bullets: [
        "Separate 12-bit address space (0x000–0xFFF) — distinct from the 32 integer registers x0–x31.",
        "csrrw writes atomically; csrrs sets masked bits; csrrc clears masked bits (all return old value).",
        "Core M-mode set: mstatus, misa, mtvec, mepc, mcause, mtval, mie/mip, plus satp for Sv32 paging.",
        "sstatus/sie/sip are masked aliases of mstatus/mie/mip so S-mode cannot touch M-mode controls.",
        "64-bit counters (time/cycle/instret + h halves) give Linux monotonic timekeeping and stats."
      ],
      qa: [
        {
          q: "Why use csrrs instead of just reading and writing a CSR with normal loads?",
          a: "Interrupts can fire between a separate read and write. csrrs/csrrc read the old value and flip bits in a single atomic instruction, preventing race conditions when toggling control flags."
        },
        {
          q: "Why is satp so important during Linux boot?",
          a: "Writing satp flips bit 31 (MODE = 1) to enable Sv32 virtual memory and points the hardware page-table walker at the root page table's physical page number (PPN). Until satp is set, all addresses are physical."
        },
        {
          q: "What happens when code writes zero via csrrsi x5, misa, 0?",
          a: "Because the immediate is 0, the RISC-V spec forbids performing a write. It behaves as a pure read into x5, which avoids trapping even on read-only CSRs."
        }
      ]
    },
    {
      id: "traps",
      num: "03",
      kicker: "Traps",
      title: "Traps, Interrupts & Precise State",
      simple: "A trap is an emergency detour: the CPU pauses what it is doing, bookmarks its exact spot, lets OpenSBI or Linux handle the event, and then returns to resume cleanly. There are two kinds. Synchronous exceptions happen because the current instruction hit a snag (like running an unknown instruction, asking the OS for help via ecall, or touching an unmapped memory page) — you cannot ignore them. Asynchronous interrupts come from outside (like a timer alarm or a key arriving on UART) — the CPU can briefly put them on hold when it is busy.",
      detailed: "When a trap fires, the CPU hardware performs an atomic handshake: save the instruction's PC into mepc (or sepc), write the reason into mcause (bit 31 = 1 for interrupt, 0 for exception, plus the numeric code), record supporting context in mtval (faulting address for page/access faults, bad instruction word for illegal op, or 0), save the current privilege and interrupt-enable bit into mstatus (MPP/MPIE) or sstatus (SPP/SPIE), clear MIE/SIE so nested interrupts pause, and jump to mtvec (or stvec). Sync exceptions are NEVER masked by mstatus.MIE; async interrupts require both global MIE/SIE and the matching per-source bit in mie/sie. Delegation CSRs (medeleg for exceptions, mideleg for interrupts) let S-mode catch its own page faults and U-mode syscalls directly, avoiding slow firmware detours. Finishing the handler executes mret or sret to restore PC, privilege, and interrupt enable.",
      master: "Precise trap semantics mean that at faulting instruction I, every older instruction has committed its architectural state while I and every younger instruction leave zero side effects (no clobbered rd, no partial store). Our current RTL breaks this in five ways: mepc/dpc saves PC+8 instead of ma_wb.pc (S2), mcause is never wired in (S3), sync traps are wrongly gated by MIE (S4), mip stays sticky (S5), and mie.* bits are ignored (S6). Spec nuances: (1) Interrupt priority at equal privilege is MEI, MSI, MTI, SEI, SSI, STI. (2) Global MIE only gates interrupts while executing in M-mode — an enabled M-mode interrupt still preempts S-mode and U-mode even when mstatus.MIE = 0. (3) ecall saves the ecall PC itself; handlers advance sepc/mepc by 4 (or 2 for C) before returning, whereas page-fault handlers keep sepc unchanged so the faulting instruction retries. (4) M-mode ecall (cause 11) cannot be delegated in medeleg. (5) Both mret and sret must clear any active lr.w/sc.w reservation.",
      bullets: [
        "Sync exceptions (ecall, illegal, page fault) are caused by an instruction and NEVER masked by MIE.",
        "Async interrupts (timer, software IPI, external UART) are gated by both MIE/SIE and mie.*/sie.*.",
        "Precise state: mepc holds the exact faulting PC, mcause the exact code, mtval the faulting address/bits.",
        "medeleg/mideleg route S/U traps directly to Linux in S-mode instead of bouncing through OpenSBI.",
        "mret and sret restore PC, privilege level, and previous interrupt-enable state atomically."
      ],
      qa: [
        {
          q: "Why would masking an illegal instruction or page fault with MIE break Linux?",
          a: "Interrupts are disabled inside trap handlers and critical sections. If synchronous faults were blocked whenever MIE = 0, a demand-paging fault or bad instruction inside those windows would be silently skipped instead of repaired, corrupting execution."
        },
        {
          q: "What does 'precise trap' mean in plain terms?",
          a: "It means the CPU leaves a clean snapshot: everything before the problem instruction finished, and the problem instruction (plus anything after it) looks like it never started — so Linux can fix the page fault and replay that exact instruction."
        },
        {
          q: "When returning from a trap, do you always add 4 to mepc/sepc?",
          a: "No. For ecall (syscall), software adds 4 so execution moves to the next instruction. For a page fault, software leaves mepc/sepc untouched so the CPU retries the load, store, or fetch now that the page is mapped."
        }
      ]
    },
    {
      id: "isa",
      num: "04",
      kicker: "ISA",
      title: "RISC-V Extensions (RV32IMA + Zicsr + Zifencei + C)",
      simple: "RISC-V is built like modular building blocks. RV32I is the tiny base kit with basic arithmetic, branches, and memory reads/writes — enough for a simple microcontroller, not enough for Linux. You snap on M for hardware multiply and divide, A for unbreakable shared-memory locks, Zicsr to control the CPU's dashboard dials, and Zifencei to make sure newly written code is visible before the CPU runs it. C is an optional brick that packs common instructions into half the space.",
      detailed: "Mainline RV32 Linux and OpenSBI target RV32IMA + Zicsr + Zifencei (soft-float ilp32, no FPU needed). M adds mul*/div*/rem*; on our GW1NR-9C FPGA an iterative multi-cycle divider/multiplier saves LUTs compared to single-cycle arrays. A splits into Zalrsc (lr.w load-reserved, sc.w store-conditional) and Zaamo (atomic read-modify-write ops like amoswap.w, amoadd.w, amoand.w, amoor.w). Linux spinlocks, mutexes, and refcounts need A because a plain load-add-store takes three separate instructions and can be torn apart by an interrupt, losing updates. Zicsr adds the CSR instructions needed for traps and paging. fence orders data/MMIO reads and writes so hardware never reorders device traffic; fence.i (Zifencei) flushes the pipeline and instruction cache after stores write executable code into RAM. C (16-bit compressed instructions) shrinks binaries by roughly 25% and is optional for v1.",
      master: "M-ext defines zero trap-on-error cases: div/divu by zero yield all-ones (0xFFFF_FFFF) and rem/remu yield the dividend; signed INT_MIN / -1 (0x8000_0000 / -1) yields INT_MIN for div and 0 for rem. In Zalrsc, our single-hart lr.w reservation register must be cleared on any trap, mret/sret, or intervening store; sc.w writes 0 to rd on success and non-zero (typically 1) on failure, and all lr/sc/amo addresses must be naturally 4-byte aligned (else Address Misaligned exception). Note Zaamo instructions carry aq/rl ordering bits (which stay trivial on an in-order single-core pipeline once memory writes drain). fence (in RV32I MISC-MEM) separates predecessor/successor sets (I/O/R/W) and matters for MMIO vs RAM ordering; fence.i is mandatory whenever Linux populates text pages or OpenSBI loads a payload (currently illegal in our RTL, bug L1). Also note current bugs: no A extension (L3), M ops return 0 instead of trapping (O3), and misa does not advertise M/A (L5).",
      bullets: [
        "RV32I: 32-bit base integers, branches, loads/stores, and ecall/ebreak.",
        "M: multiply/divide/remainder — built iteratively on GW1NR-9C to conserve LUT4s.",
        "A (Zalrsc + Zaamo): lr.w/sc.w and amo* — required so Linux spinlocks and refcounts cannot race.",
        "Zicsr: atomic CSR instructions powering traps, privilege switches, and paging.",
        "fence / fence.i (Zifencei): order memory/MMIO and sync instruction caches after writing code.",
        "C (optional v1): 16-bit compressed ops that shrink kernel/app code size by ~25%."
      ],
      qa: [
        {
          q: "We only have one CPU core — why does Linux still require the A extension?",
          a: "Two reasons: pre-built RV32IMA binaries and kernel code emit lr.w/sc.w and amo* unconditionally, and even on one core an interrupt firing mid-update between a load and a store causes the same lost-update bug as a second core."
        },
        {
          q: "What breaks if fence.i is missing or left as an illegal instruction?",
          a: "Programs that copy code into RAM (like OpenSBI payloads, dynamic loaders, or JITs) execute fence.i to flush stale instructions out of the pipeline and I-cache. Without it, the CPU either traps immediately (L1) or executes garbage old bytes."
        },
        {
          q: "Does Linux raise a trap on divide-by-zero in RV32M?",
          a: "No. RISC-V M-extension hardware never traps on divide-by-zero or INT_MIN / -1; it returns defined sentinel values (0xFFFF_FFFF / dividend, or INT_MIN / 0) and leaves trap checks to compilers if desired."
        }
      ]
    },
    {
      id: "mmu",
      num: "05",
      kicker: "MMU",
      title: "Virtual Memory (Sv32 MMU)",
      simple: "Virtual memory gives every program its own private numbered notebook starting at the same page numbers, even though all programs share one physical 8 MB PSRAM chip. The MMU (Memory Management Unit) sits between the CPU and RAM like a fast translator, quietly turning each program's 'fake' virtual address into its real physical slot. If a program tries to peek at Linux's pages or another app's memory, the translator slams the door and raises a page fault.",
      detailed: "Sv32 splits every 32-bit Virtual Address (VA) into three pieces: VPN[1] (bits 31:22, 10 bits = 1,024 entries), VPN[0] (bits 21:12, 10 bits = 1,024 entries), and the page offset (bits 11:0, 12 bits = 4 KB). When satp.MODE = 1, the hardware Page Table Walker (PTW) starts at the root table at satp.PPN × 4096 and reads the 4-byte level-1 PTE indexed by VPN[1]. If R = W = X = 0, that PTE points to a level-0 table where VPN[0] picks the leaf PTE for a 4 KB page; if R = 1 or X = 1 at level 1, the walk stops early and maps a 4 MB megapage directly (great for mapping the Linux kernel cleanly). The leaf's 22-bit PPN combines with the 12-bit offset to produce a 34-bit Physical Address (PA). Because walking two levels in PSRAM on every access would stall the CPU, a small direct-mapped TLB (4–8 entries on GW1NR-9C) caches recent translations; sfence.vma flushes stale TLB entries whenever Linux edits page tables.",
      master: "Sv32 produces a 34-bit PA (16 GB architectural space), yet our bus is only 32 bits wide. Silently truncating bits [33:32] aliases addresses above 4 GB onto low RAM and corrupts memory; therefore, if PPN[21:20] != 0 in a valid PTE (or table pointer), hardware MUST raise an Instruction/Load/Store Access Fault (causes 1/5/7), not a Page Fault. Page Faults (causes 12/13/15, with VA in stval) fire when: V = 0; R = 0 and W = 1 (reserved); a level-0 PTE has R = W = X = 0 (non-leaf at leaf level); a level-1 leaf megapage has PPN[0] (PTE[19:10]) != 0 (misaligned superpage); or permission checks fail (U bit vs mode, sstatus.SUM allowing S-mode access to U=1 pages, sstatus.MXR making X-only pages readable, mstatus.MPRV for M-mode data accesses). For A (Accessed) and D (Dirty) bits, our v1 design omits svadu from the DTB and faults on A = 0 or store/AMO with D = 0 so Linux updates A/D in software, keeping the PTW FSM compact. Note sfence.vma supports global flush, by-VA (rs1 != x0), and by-ASID (rs2 != x0) forms.",
      bullets: [
        "32-bit VA split: VPN[1] (10 bits) + VPN[0] (10 bits) + page offset (12 bits).",
        "2-level walk via satp.PPN produces either a 4 KB page (level 0) or 4 MB megapage (level 1, PPN[0] = 0).",
        "Output is a 34-bit PA (22-bit PPN + 12-bit offset); PPN[21:20] != 0 MUST raise an Access Fault (1/5/7).",
        "4–8 entry TLB caches translations to fit GW1NR-9C LUTs; sfence.vma invalidates stale entries.",
        "v1 omits svadu so Linux sets A/D bits in software upon A = 0 or write-to-D = 0 page faults (12/13/15)."
      ],
      qa: [
        {
          q: "Why must PPN[21:20] != 0 raise an Access Fault instead of just chopping off the top 2 bits?",
          a: "Our SoC only wires 32 physical address bits (4 GB max). If hardware chopped off bits [33:32], a mapping above 4 GB would secretly wrap around and overwrite memory at 0x0000_0000–0xFFFF_FFFF, violating the Sv32 spec and causing silent corruption."
        },
        {
          q: "What is the benefit of supporting 4 MB megapages alongside 4 KB pages?",
          a: "A single level-1 leaf PTE maps an entire 4 MB chunk (like the Linux kernel image), skipping the second memory read during page-table walks and preserving scarce entries in our 4–8 entry TLB."
        },
        {
          q: "Why does Linux have to run sfence.vma after updating a page table in RAM?",
          a: "The hardware TLB caches old VA-to-PA mappings and does not automatically watch RAM writes. Without sfence.vma, the CPU keeps using stale addresses or old permissions even after the PTE changed."
        }
      ]
    },
    {
      id: "irq",
      num: "06",
      kicker: "Interrupts",
      title: "Interrupt Controllers (CLINT vs PLIC)",
      simple: "A RISC-V CPU core does not want dozens of wires poking it directly. Instead, it uses two helpers. CLINT is the core's personal alarm clock and intercom, sitting right next to it to wake Linux up every few milliseconds for scheduling. PLIC is the building's front desk: peripherals like the UART ring the desk, the desk sorts alerts by priority, and tells the CPU which device needs attention so Linux can answer and hang up.",
      detailed: "The QEMU virt-aligned memory map places CLINT at 0x0200_0000 (64 KB) and PLIC at 0x0C00_0000 (64 MB window). CLINT is core-local (no shared prioritization): msip[0] at +0x0000 triggers a software interrupt/IPI (bit 0 drives mip.MSIP); 64-bit mtimecmp at +0x4000 holds the wake-up target; 64-bit mtime at +0xBFF8 counts upward continuously at timebase-frequency. Whenever mtime ≥ mtimecmp, CLINT asserts the timer interrupt line (MTIP). PLIC aggregates external peripheral IRQs (such as the NS16550A UART at 0x1000_0000 and optional GPIO) with per-source priority (0 = off), pending bits, per-context enable masks, and a threshold. When an enabled source exceeds the threshold, PLIC asserts irq_ext (MEIP/SEIP). Linux runs a Claim/Complete handshake: read the Claim register to receive the highest-priority pending IRQ ID, service the device (e.g. read UART RBR), then write that ID back to Complete.",
      master: "Keeping CLINT local avoids stalling fast timer ticks behind slow peripheral bus arbitration, while PLIC scales cleanly across many external sources and harts. On RV32 (32-bit bus), 64-bit mtime/mtimecmp accesses can tear: reading mtime safely uses a hi–lo–hi retry loop, and writing mtimecmp safely writes hi = 0xFFFF_FFFF first, then lo, then the new hi so no spurious mid-update match fires. At reset, mtimecmp MUST NOT be 0 (current bug O9 causes an immediate interrupt storm since mtime ≥ 0); initialize it to all-ones or wait for firmware setup. Note mip.MTIP/MEIP/MSIP are hardware-driven level lines — moving mtimecmp above mtime clears MTIP immediately (fixing sticky mip bug S5), and plic.sv must actually connect to core0.irq_ext (fixing S11). OpenSBI catches M-mode timer traps, writes mip.STIP to forward ticks to S-mode, and clears mip.STIP while reprogramming mtimecmp when Linux calls SBI set_timer; S-mode UART IRQs can be routed directly to an S-mode PLIC context described in the DTB. Remember a PLIC Claim masks re-notification for that gateway until Complete is written.",
      bullets: [
        "Two controllers by design: CLINT handles per-core timing/IPIs; PLIC arbitrates shared device IRQs.",
        "CLINT (0x0200_0000): msip[0] (+0x0000), 64-bit mtimecmp (+0x4000), 64-bit mtime (+0xBFF8).",
        "PLIC (0x0C00_0000): priority, pending, enable, threshold, and Claim/Complete protocol.",
        "Claim returns the winning IRQ ID and suppresses repeats; writing Complete re-arms the source.",
        "Fixes needed: rewrite 32-bit CLINT + mtimecmp = 0 reset (O9, S5) and wire PLIC stub to irq_ext (S11)."
      ],
      qa: [
        {
          q: "Why didn't RISC-V put the timer inside the PLIC with the UART?",
          a: "Timers and inter-processor interrupts belong tightly to each CPU core and fire frequently. Putting them in CLINT keeps them fast and local, leaving PLIC dedicated to prioritizing external I/O lines across the SoC."
        },
        {
          q: "What happens if Linux forgets to write the Complete register after handling a UART byte?",
          a: "The PLIC gateway keeps that IRQ ID in flight and will not forward any further interrupts from the UART, making the interactive console appear frozen even though characters keep arriving."
        },
        {
          q: "Why do we get an interrupt storm if mtimecmp resets to 0?",
          a: "The timer fires whenever unsigned mtime ≥ mtimecmp. Starting at mtime = 0 and mtimecmp = 0 makes that condition true on clock cycle 0, trapping the CPU nonstop before firmware can program a future deadline."
        }
      ]
    },
    {
      id: "boot",
      num: "07",
      kicker: "Boot & Memory",
      title: "Boot Chain, Caches & CDC",
      simple: "Booting Linux is a relay race across five stages, each smarter than the last. A tiny permanent Boot ROM hands off to OpenSBI firmware, which prepares the board and reads a hardware map called the Device Tree (DTB). Then OpenSBI launches the Linux kernel, which wakes up a tiny in-memory toolbox called BusyBox initramfs so you finally get a shell prompt. To fit that whole race on our Tang Nano 9K, we step up from 16 KB of fast internal BRAM to 8 MB of embedded PSRAM, add tiny caches so the CPU isn't constantly waiting on PSRAM, and place a safe translator bridge (CDC) between clocks that tick at different speeds.",
      detailed: "Aligned to the QEMU virt map, the exact same binaries run unmodified across QEMU, Verilator, and FPGA: (1) Boot ROM (0x0000_1000, 4 KB) loads firmware into RAM on FPGA and jumps to 0x8000_0000; (2) OpenSBI fw_payload (0x8000_0000, ~200 KB) initializes M-mode, prints its banner on UART, and drops to S-mode via mret with a0 = hartid and a1 = DTB address; (3) Device Tree Blob / DTB (0x8070_0000) tells Linux the ISA (rv32ima), MMU (riscv,sv32), timebase-frequency, RAM range, CLINT, PLIC, and NS16550A UART; (4) Stripped RV32 Linux Image (0x8008_0000, ~3–4 MB) enables paging and drivers; (5) BusyBox initramfs cpio.gz (0x8050_0000, under 1 MB) mounts root in RAM and spawns /bin/sh. On the GW1NR-9C (8,640 LUT4, 26 BSRAM = 58.5 KB ceiling), the 8 MB RAM is embedded PSRAM (two 32 Mbit dies, HyperRAM-like DDR burst interface — NOT SDRAM). Its ~15–25 cycle burst latency demands compact 2–4 KB direct-mapped BSRAM I$/D$ caches, and crossing between the CPU clock (~20–40 MHz) and PSRAM clk_out PLL clock requires an async CDC bridge (FIFO or handshake) plus per-domain async-assert/sync-deassert resets.",
      master: "Default RV32 OpenSBI sets FW_PAYLOAD_OFFSET = 0x400000 (4 MiB), which wastes half of our 8 MB PSRAM; we MUST lower it to 0x40000–0x100000 (and use fw_jump in fast dev loops). Memory hygiene keeps Linux 6.12+ from OOMing: strip net/PCI/USB/debug, set CONFIG_DEBUG_INFO_NONE=y and CONFIG_MODULES=n, and keep initramfs under 1 MB (or place rootfs on the 4 MB external SPI flash or SD). If 8 MB MMU Linux still OOMs or LUTs saturate past 8,640, strip JTAG DM, shrink caches/TLB, or fall back to RV32 nommu (6.6 / 6.18 LTS). Watch cache coherence: because I$ and D$ are separate direct-mapped BSRAM caches without hardware snooping, software writing instructions to RAM relies on fence.i to flush/refill I$. Finally, crossing clocks without an async CDC bridge causes metastability and silent data corruption; pair the bridge with real SDC timing constraints (fixing B4), and ensure debug ndmreset never gates the DM/DTM clock (S12). Always validate fw_payload.bin/Image/DTB in qemu-system-riscv32 -M virt before debugging RTL.",
      bullets: [
        "Relay chain: Boot ROM (0x0000_1000) → OpenSBI fw_payload (0x8000_0000) → DTB → Linux Image → BusyBox initramfs.",
        "Lower FW_PAYLOAD_OFFSET from the 4 MiB default to 0x40000–0x100000 so Linux fits inside 8 MB PSRAM.",
        "GW1NR-9C 8 MB RAM is embedded PSRAM (not SDRAM), with ~15–25 cycle burst latency.",
        "2–4 KB direct-mapped BSRAM I$/D$ caches hide PSRAM latency inside the 26 BSRAM / 8,640 LUT4 budget.",
        "Async CDC bridge + per-domain reset synchronizers + SDC constraints prevent metastability between CPU and PSRAM clocks."
      ],
      qa: [
        {
          q: "Why use a Device Tree Blob (DTB) instead of hardcoding addresses inside Linux?",
          a: "RISC-V SoCs do not auto-enumerate buses like PCIe. The DTB lets one generic RV32 Linux kernel discover RAM size, UART reg-shift, CLINT, PLIC, and timer frequency across QEMU, Verilator, and the Tang Nano 9K without recompiling the kernel."
        },
        {
          q: "Can we boot Linux straight from uncached 8 MB PSRAM to save BSRAM?",
          a: "Functionally yes in theory, practically no: every instruction fetch and data access would pay ~15–25 cycles of burst latency, slowing Linux boot and shell interaction down by an order of magnitude. Small 2–4 KB I$/D$ caches solve that cheaply."
        },
        {
          q: "Why do we need a CDC bridge if both clocks come from the same Tang Nano 9K crystal?",
          a: "Even when derived from one 27 MHz oscillator via PLLs, the CPU clock (~20–40 MHz) and the Gowin PSRAM HS IP clk_out domain have different frequencies/phases. Raw flip-flop transfers violate setup/hold timing and cause metastability; an async FIFO or handshake makes the crossing deterministic."
        }
      ]
    }
  ]
};
