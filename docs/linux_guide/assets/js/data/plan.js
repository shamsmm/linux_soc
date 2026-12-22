/* Two-person plan: phases keep their numbers, but independent ones run side by side. */
window.SOCG.plan = {
  area: [["rv_core pipeline",2546],["Register file",1067],["Debug module + JTAG",840],["ALU + CSRs",376],["Everything else",188]],
  waves: [
    { id: "Kickoff", a: "Together: agree the Wishbone rules below and the memory map. Apply the candidate core fixes as the first pull request.", b: "Together: get the repro kit running for both of you, then add riscv-tests.", gate: "Both of you get the same pass and fail list on your own machines." },
    { id: "Wave 1<br>Fix today's bugs", a: "<b>P0 core.</b> Hangs and double execution: S14–S16. ALU, branches and loads: S8–S10, S17–S19. Traps: S2–S6, L1, L2, L6, L8, L9, O3. Debugger: D1, D2. Then move the register file into SSRAM.", b: "<b>P0 platform.</b> Tests: T1–T3, T6, T7. Reset: S12. Debug and JTAG: D8–D10. Build: B5, B6.", gate: "Random word-only programs, interrupt sweep and halt sweep show 0 failures. rv32ui-p passes except the byte and halfword memory tests, which need S1 and S7 from Wave 2. GDB can step and read registers." },
    { id: "Wave 2<br>Wishbone", a: "<b>WB core.</b> Native Wishbone fetch and load/store ports, with SEL and access faults.", b: "<b>WB platform.</b> Interconnect, arbiter, RAM, ROM, GPIO, CLINT and debug master. This fixes the bus bugs: S1, S7, S13, D3–D7.", gate: "No old bus signals or adapters left. Wishbone checks pass on every port. rv32ui-p passes 100%, and random programs with all load and store sizes show 0 failures." },
    { id: "Wave 3", a: "<b>P2.</b> M and A extensions, L5.", b: "<b>P1.</b> QEMU virt map, 64-bit CLINT, UART, large simulated RAM, S20, all as Wishbone slaves. Start building the Linux image in QEMU.", gate: "rv32um-p and rv32ua-p pass. A C program at 0x80000000 prints over UART and takes timer interrupts." },
    { id: "Decision", a: "Measure area with M, A, UART and CLINT in place.", b: "Try an M-mode nommu kernel in Verilator. It needs neither P3 nor P4.", gate: "Choose: MMU Linux on this board, nommu Linux on this board, or MMU Linux on a larger FPGA." },
    { id: "Wave 4", a: "<b>P3 core half.</b> M/S/U modes, delegation, CSR table, L4, L7.", b: "<b>P3 platform half + P5 software.</b> PLIC (S11). OpenSBI, kernel and initramfs booting in QEMU with 8 MB. PSRAM test on the real board, on its own.", gate: "rv32mi-p and rv32si-p pass. OpenSBI banner in Verilator. The image boots in QEMU. PSRAM passes a memory test on the board." },
    { id: "Wave 5", a: "<b>P4.</b> Page-table walker, TLB, sfence.vma, T5.", b: "<b>P6 memory half.</b> I$ and D$ with Wishbone burst fills, clock crossing, PLL, timing constraints (B4), D11, S21.", gate: "All *-v-* tests pass, with caches both on and off." },
    { id: "Wave 6", a: "<b>P5, then P6, together.</b> A takes kernel traps and MMU faults.", b: "<b>P5, then P6, together.</b> B takes console, memory and timing problems.", gate: "A shell in Verilator, then a shell over the board's UART." }
  ],
  contract: [
    "<b>Standard:</b> Wishbone B4, classic cycles, 32-bit address and data, 8-bit granularity. No pipelined mode. One set of signal names everywhere.",
    "<b>Byte enables:</b> SEL[3:0] picks the bytes. The master puts store data on the right byte lanes, and picks and extends load data itself. This removes S1 and S7 from every slave.",
    "<b>Waiting:</b> the master holds CYC, STB, ADR, DAT, SEL and WE stable until ACK or ERR. A slave may take any number of cycles.",
    "<b>Side effects:</b> a slave changes state only when CYC, STB and WE are all high, once per ACK. This fixes D3.",
    "<b>Errors:</b> every access ends in ACK or ERR. The interconnect answers ERR for unmapped addresses, and the core turns it into an access fault. This removes S13.",
    "<b>Masters:</b> fetch, load/store and the debug module. The page-table walker shares the load/store port inside rv_core. The arbiter may switch masters only when CYC is low, so an atomic holds CYC across its read and write.",
    "<b>Bursts:</b> single accesses at first. Add CTI/BTE incrementing bursts with the caches in Wave 5, for cache line fills only.",
    "<b>Not part of Wishbone:</b> interrupts, and the fence.i flush request to the I$ with its done reply. These stay as separate wires."
  ],
  own: [
    ["A · Core", "src/rv_core/ (except clint.sv and bus_if.sv)", "Pipeline, traps, CSRs, M/A, MMU"],
    ["B · Platform", "src/interconnect/, src/*.sv, src/rv_core/clint.sv, test/", "Bus, memory, peripherals, debug module, FPGA, tests, software image"],
    ["Both must approve", "src/rv_core/bus_if.sv (becomes the Wishbone interface), memory map, src/soc.sv ports", "The contract between the lanes"]
  ],
  recs: [
    ["Move to Wishbone right after the bug fixes", "Linux does not see or care about the bus, so this is not a Linux requirement. It is worth doing because SEL and ERR fix gaps you must fix anyway, and open-source cores can plug in. Do it before P1, or every new peripheral gets written twice."],
    ["Treat area as the main risk", "The 28 October build already uses 5,350 of 8,640 logic cells (62%) and 86% of the CLS blocks, before M, A, S-mode, MMU, caches, UART or PSRAM. The guide starts checking area at P1; check it from the first change."],
    ["Shrink the register file first", "It costs 1,067 LUTs and 992 flip-flops, because its reset loop stops the tool from using RAM. Without the reset it can go into SSRAM. This is probably the cheapest saving in the design."],
    ["Test first, then fix", "Get the test runner working before touching RTL. P0 has many small fixes that hide each other."],
    ["Start the Linux image early", "Building and booting it in QEMU needs no RTL, so it should not wait for P5."],
    ["Try the PSRAM early", "It is the biggest hardware unknown. A small standalone memory test on the board can be done long before the caches."],
    ["Decide about the MMU before P3", "S-mode and the MMU are only worth building if they fit. A nommu kernel gives you a first Linux boot without them. Check nommu userspace support for RV32 in your chosen kernel first. The Tang Nano 20K, with 20,736 LUT4, is the obvious larger board."]
  ]
};
