/* ==========================================================================
   data/integration.js — SoC integration walkthrough, bus protocol, and blocks
   ========================================================================== */

window.SOCG = window.SOCG || {};

SOCG.integration = {
  steps: [
    {
      num: 1,
      title: "FPGA top wrapper, clock divider, and JTAG tri-state",
      file: "src/top.sv",
      summary: "Gowin_CLKDIV divides the 27 MHz sysclk down to 3.375 MHz clk. Reset is combined as rst_n = !ndmreset & sysrst_n and feeds both the divider and soc.sv. A Gowin TBUF primitive drives inout tdo_tristate from tdo using active-low OEN = !tdo_en."
    },
    {
      num: 2,
      title: "SoC fabric interfaces and rv_core instantiation",
      file: "src/soc.sv",
      summary: "soc #(.CDC(\"REG\")) instantiates three master_bus_if handles (ibus_if_core0, dbus_if_core0, dbus_if_dm0) and six slave_bus_if handles. rv_core boots at INITIAL_PC = 32'h2000_0000 and wires into I-bus, D-bus, irq_sw0/irq_timer0, and debug control/register ports."
    },
    {
      num: 3,
      title: "Split I-bus and D-bus combinational crossbars",
      file: "src/interconnect/ibus_interconnect.sv, dbus_interconnect.sv",
      summary: "Both interconnects decode addr[31:28] combinationally and grant requests immediately (bgnt = breq). I-bus maps 0x2 to Boot ROM and 0xF to BRAM; D-bus maps 0x3 to GPIO, 0xD to PLIC, 0xE to CLINT, and 0xF to BRAM."
    },
    {
      num: 4,
      title: "Memory and MMIO slave attachment",
      file: "src/soc.sv",
      summary: "rom_wrapped attaches read-only to I-bus, while memory_wrapped exposes dual-port BRAM to both I-bus and D-bus. gpio_wrapped drives the 8-bit inout gpio header and clint drives irq_sw0/irq_timer0. dbus_if_plic0 is decoded on D-bus, but no PLIC module is instantiated."
    },
    {
      num: 5,
      title: "JTAG DTM + DM integration and halted D-bus takeover",
      file: "src/soc.sv, src/interconnect/dbus_interconnect.sv",
      summary: "dtm_jtag bridges JTAG pins to DMI under sysrst_n (bypassing ndmreset) and connects to dm. When core0 asserts halted, dbus_interconnect muxes all D-bus slave inputs and return channels away from dbus_if_core0 onto dbus_if_dm0 for debugger memory access."
    }
  ],

  harvard: {
    title: "Modified Harvard Split Bus (I-Bus vs D-Bus)",
    summary: "The core splits instruction fetches and data transactions across two independent master_bus_if channels so the 5-stage pipeline never stalls on a shared memory port.",
    points: [
      "Eliminates IF/MEM structural hazards: IF can fetch the next instruction over ibus_if_core0 in the same cycle MEM executes a load or store over dbus_if_core0.",
      "Dual-port Gowin_DPB BRAM (memory_wrapped) connects its read-only port to ibus_if_mem0 and its read/write port to dbus_if_mem0, serving instruction and data traffic in parallel at 0xF000_0000.",
      "Modified Harvard address visibility: Boot ROM (0x2000_0000) is I-bus only, MMIO peripherals (GPIO/CLINT/PLIC) are D-bus only, and BRAM is shared across both buses for self-loaded code and data.",
      "Read-only enforcement on I-bus: ibus_interconnect hardwires ttype = READ for both ROM and BRAM and forces tsize = WORD, wdata = 0 on the ROM port."
    ]
  },

  busProtocol: {
    title: "Custom Lightweight SystemVerilog Bus Interface",
    summary: "This SoC does NOT use AXI4 or Wishbone. It defines a minimal custom master_bus_if / slave_bus_if pair in src/rv_core/bus_if.sv (with enums in bus_if_types_pkg.sv) tailored for single-beat, zero-arbitration FPGA transfers.",
    signals: [
      { name: "addr", width: "32", dir: "M → S", desc: "Byte address of the transaction; upper nibble addr[31:28] drives interconnect slave decode." },
      { name: "wdata", width: "32", dir: "M → S", desc: "Write payload driven by master on WRITE transactions (zeroed on I-bus ROM port)." },
      { name: "rdata", width: "32", dir: "S → M", desc: "Read data returned by the selected slave and muxed back to the active master." },
      { name: "tsize", width: "2", dir: "M → S", desc: "Transfer width enum tsize_e: BYTE (0), HALFWORD (1), or WORD (2)." },
      { name: "ttype", width: "1", dir: "M → S", desc: "Transfer direction enum ttype_e: READ (0) or WRITE (1); forced to READ on I-bus." },
      { name: "bstart", width: "1", dir: "M → S", desc: "Transaction start strobe asserted by the master during the address/start phase." },
      { name: "breq", width: "1", dir: "M → IC", desc: "Master bus request signal (master_bus_if only)." },
      { name: "bgnt", width: "1", dir: "IC → M", desc: "Bus grant returned by interconnect; currently wired combinationally as bgnt = breq." },
      { name: "bdone", width: "1", dir: "S → M", desc: "Completion strobe asserted by the selected slave when rdata is valid or write finishes." },
      { name: "berror", width: "1", dir: "S → M", desc: "Bus error indicator; tied to 1'b0 in both interconnects (never asserted on unmapped hits)." },
      { name: "ss", width: "1", dir: "IC → S", desc: "Slave-select signal (slave_bus_if only) asserted by the interconnect's addr[31:28] decoder." }
    ],
    timingSvg: [
      "<svg viewBox='0 0 680 210' width='100%' role='img' aria-label='Custom 2-cycle bus timing diagram'>",
      "<rect x='1' y='1' width='678' height='208' rx='8' fill='var(--panel-2)' stroke='var(--line)'/>",
      "<g stroke='var(--line)' stroke-dasharray='3 3' stroke-width='1'>",
      "<line x1='120' y1='26' x2='120' y2='188'/>",
      "<line x1='250' y1='26' x2='250' y2='188'/>",
      "<line x1='380' y1='26' x2='380' y2='188'/>",
      "<line x1='510' y1='26' x2='510' y2='188'/>",
      "<line x1='640' y1='26' x2='640' y2='188'/>",
      "</g>",
      "<g font-family='monospace' font-size='11' font-weight='600' text-anchor='middle'>",
      "<text x='185' y='20' fill='var(--muted)'>T0: IDLE</text>",
      "<text x='315' y='20' fill='var(--accent)'>T1: START / AD</text>",
      "<text x='445' y='20' fill='var(--accent)'>T2: DO / bdone</text>",
      "<text x='575' y='20' fill='var(--muted)'>T3: IDLE</text>",
      "</g>",
      "<g font-family='monospace' font-size='11' fill='var(--text)'>",
      "<text x='14' y='50'>bclk</text>",
      "<text x='14' y='82'>bstart / ss</text>",
      "<text x='14' y='114'>addr / ctrl</text>",
      "<text x='14' y='146'>rdata</text>",
      "<text x='14' y='178'>bdone</text>",
      "</g>",
      "<path d='M120,54 V36 H185 V54 H250 V36 H315 V54 H380 V36 H445 V54 H510 V36 H575 V54 H640' fill='none' stroke='var(--muted)' stroke-width='1.6'/>",
      "<path d='M120,86 H250 V68 H380 V86 H640' fill='none' stroke='var(--accent)' stroke-width='2'/>",
      "<path d='M120,109 H246 L254,100 H506 L514,109 L506,118 H254 L246,109 M514,109 H640' fill='none' stroke='var(--text)' stroke-width='1.5'/>",
      "<text x='380' y='113' font-family='monospace' font-size='10.5' fill='var(--text)' text-anchor='middle'>addr, tsize, ttype, wdata (valid)</text>",
      "<path d='M120,141 H376 L384,132 H506 L514,141 L506,150 H384 L376,141 M514,141 H640' fill='none' stroke='var(--accent)' stroke-width='1.6'/>",
      "<text x='445' y='145' font-family='monospace' font-size='10.5' fill='var(--accent)' text-anchor='middle'>rdata valid</text>",
      "<path d='M120,182 H380 V164 H510 V182 H640' fill='none' stroke='var(--accent)' stroke-width='2'/>",
      "<text x='380' y='201' font-family='sans-serif' font-size='10.5' fill='var(--muted)' text-anchor='middle'>Master asserts bstart on T1 (bgnt=breq, ss=1); slave latches address and returns rdata + bdone on T2.</text>",
      "</svg>"
    ].join(""),
    gaps: [
      "No 4-bit write byte-enable strobes (wstrb): tsize encodes BYTE/HALFWORD/WORD, but BRAM lacks per-byte write masking so sb/sh clobber full 32-bit words (S1).",
      "Deadlock on unmapped addresses: default branches in ibus_interconnect and dbus_interconnect leave bdone = 0 and berror = 0, hanging the core instead of raising a bus-fault trap (S13).",
      "No burst transfers, cacheline fills, or atomic lock signaling: Linux cache refills, PSRAM controllers, and RV32A atomics require multi-beat bursts or bus-level read-modify-write support."
    ],
    comparison: [
      {
        bus: "This Custom Simple Bus",
        complexity: "Minimal (~11 signals, comb mux)",
        lutCost: "Very Low",
        byteEnable: "No (2-bit tsize only)",
        bursting: "No (single beat)",
        pipelining: "No (blocking 2-cycle)",
        bestUse: "Small FPGA bring-up & teaching SoCs"
      },
      {
        bus: "Wishbone",
        complexity: "Low-Medium (stb/cyc/ack/sel)",
        lutCost: "Low",
        byteEnable: "Yes (4-bit sel_i)",
        bursting: "Optional (B3/B4 CTI)",
        pipelining: "Optional (B4 pipelined)",
        bestUse: "Open-source FPGA SoCs & LiteX/RV32 cores"
      },
      {
        bus: "AXI4-Lite",
        complexity: "Medium-High (5 decoupled channels)",
        lutCost: "Medium",
        byteEnable: "Yes (4-bit WSTRB)",
        bursting: "No (full AXI4 for bursts)",
        pipelining: "Yes (independent R/W)",
        bestUse: "Vendor IP ecosystems & Linux MMIO fabrics"
      }
    ],
    decode: [
      { bus: "I-Bus", nibble: "4'h2", range: "0x2000_0000 – 0x2FFF_FFFF", target: "rom0 (Boot ROM)", note: "4 KB read-only reset ROM; ttype=READ, tsize=WORD forced." },
      { bus: "I-Bus", nibble: "4'hF", range: "0xF000_0000 – 0xFFFF_FFFF", target: "mem0 (BRAM port A)", note: "16 KB dual-port BRAM instruction port; ttype=READ forced." },
      { bus: "D-Bus", nibble: "4'h3", range: "0x3000_0000 – 0x3FFF_FFFF", target: "gpio0 (GPIO)", note: "8-bit bidirectional GPIO (input_val, input_en, output_en, output_val)." },
      { bus: "D-Bus", nibble: "4'hD", range: "0xD000_0000 – 0xDFFF_FFFF", target: "plic0 (PLIC stub)", note: "Decoded to dbus_if_plic0, but no PLIC module is instantiated in soc.sv." },
      { bus: "D-Bus", nibble: "4'hE", range: "0xE000_0000 – 0xEFFF_FFFF", target: "clint0 (CLINT)", note: "32-bit timer/SW IRQ; matches addr[27:0] at 0xE200_4000 / 0xE200_BFF8." },
      { bus: "D-Bus", nibble: "4'hF", range: "0xF000_0000 – 0xFFFF_FFFF", target: "mem0 (BRAM port B)", note: "16 KB dual-port BRAM R/W data port; shared with DM when halted." }
    ]
  },

  components: [
    {
      name: "rv_core (IF/ID/EX/MEM/WB)",
      file: "src/rv_core/rv_core.sv",
      bus: "I-Bus & D-Bus Master",
      role: "5-stage in-order RV32I processor core booting from 0x2000_0000.",
      details: "Fetches over ibus in IF, decodes and reads registers in ID, runs ALU/branches in EX, drives the D-bus FSM and CSR accesses in MEM, and retires results/traps in WB. M-mode only; lacks M/A extensions, MMU, and precise trap semantics."
    },
    {
      name: "Register File",
      file: "src/rv_core/rv_core.sv",
      bus: "Core-internal",
      role: "32 × 32-bit general-purpose integer register bank (2R1W).",
      details: "Supplies rs1/rs2 to ID and accepts WB writebacks on the clock edge. Exposes debug read/write access (dbg_arcc, dbg_rwrdata, dbg_regout) when the hart is halted."
    },
    {
      name: "Forwarding & Hazard Unit",
      file: "src/rv_core/rv_core.sv",
      bus: "Core-internal",
      role: "Resolves data hazards via bypass paths and pipeline bubbles.",
      details: "Forwards ALU results from EX/MA and writeback values from MA/WB, inserts bubbles during multi-cycle D-bus stalls, and drains the pipeline around SYSTEM/illegal instructions."
    },
    {
      name: "ALU",
      file: "src/rv_core/alu.sv",
      bus: "Core-internal (EX)",
      role: "Combinational RV32I arithmetic, logic, shift, and comparison unit.",
      details: "Computes ADD/SUB, shifts, bitwise ops, and zero/negative/overflow/carry flags for branch resolution. Known bugs include unsigned SRA, wrong SUB overflow, unmasked shifts, and missing M-extension ops."
    },
    {
      name: "CSR File",
      file: "src/rv_core/csr.sv",
      bus: "Core-internal (MEM/WB)",
      role: "Machine-mode and debug control/status register bank.",
      details: "Implements minimal M-mode CSRs (mstatus, misa, mie, mtvec, mepc, mcause, mip) plus dcsr/dpc/dscratch0/dscratch1. Missing S-mode CSRs, trap write path to mcause, and non-sticky mip updates."
    },
    {
      name: "I-Bus & D-Bus Crossbars",
      file: "src/interconnect/ibus_interconnect.sv, dbus_interconnect.sv",
      bus: "Fabric Interconnect",
      role: "Combinational address decoders and D-bus debug master multiplexer.",
      details: "Decode addr[31:28] to assert per-slave ss and route rdata/bdone back to the active master. On D-bus, halted switches all four slave ports from core0 to debug_module; unmapped hits hang with bdone=0."
    },
    {
      name: "Boot ROM",
      file: "src/rom_wrapped.sv",
      bus: "I-Bus Slave (0x2)",
      role: "4 KB read-only instruction memory holding the reset vector.",
      details: "Mapped at 0x2000_0000 on I-bus only with a 2-state read FSM returning one 32-bit word per transaction. Needs relocation to 0x0000_1000 and a stage-1 loader for Linux bring-up."
    },
    {
      name: "Dual-Port BRAM",
      file: "src/memory_wrapped.sv",
      bus: "I-Bus & D-Bus Slave (0xF)",
      role: "16 KB on-chip SRAM shared by instruction fetch and data memory.",
      details: "Wraps a Gowin_DPB primitive with a read-only I-bus port and R/W D-bus port at 0xF000_0000. Lacks per-byte write enables (sub-word stores overwrite full words) and has halfword read selection bugs."
    },
    {
      name: "GPIO Controller",
      file: "src/gpio_wrapped.sv",
      bus: "D-Bus Slave (0x3)",
      role: "8-bit memory-mapped bidirectional general-purpose I/O.",
      details: "Exposes input_val, input_en, output_en, and output_val at 0x3000_0000, driving package pins through Gowin IOBUF primitives. No interrupt generation support."
    },
    {
      name: "CLINT",
      file: "src/rv_core/clint.sv",
      bus: "D-Bus Slave (0xE)",
      role: "Core-local timer and software interrupt controller.",
      details: "Decodes addr[27:0] for 32-bit mtimecmp (0xE200_4000) and mtime (0xE200_BFF8) and drives irq_timer0 into rv_core. irq_sw0 is tied to 0 and mtimecmp resets to 0."
    },
    {
      name: "PLIC (Stub)",
      file: "src/interconnect/plic.sv",
      bus: "D-Bus Slave (0xD, unwired)",
      role: "Placeholder external interrupt controller.",
      details: "Consists of a single assign irq_ext = 1'b0 and is never instantiated in soc.sv—dbus_if_plic0 is left dangling and core0.irq_ext is unwired, blocking external peripheral interrupts."
    },
    {
      name: "JTAG DTM + Debug Module",
      file: "src/soc.sv (dtm_jtag, dm)",
      bus: "JTAG / DMI / D-Bus Master",
      role: "External RISC-V JTAG debug transport and halt/step controller.",
      details: "dtm_jtag #(.CDC(\"REG\")) crosses tclk to clk under sysrst_n; dm handles abstract register reads/writes, halt/resume, ndmreset, and takes over D-bus as master whenever halted is asserted."
    }
  ]
};
