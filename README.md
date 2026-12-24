# RISC-V SoC (Synthesis on Gowin FPGA)
## What is this repository and it's structure
### What?
This is the repo containing JTAG transport layer, top module for the FPGA I use, GPIO for the processor using FPGA IP-cores and submodules to all other parts

### Structure

| Path | What it is |
|---|---|
| `src/rv_core/` | The RV32I core (submodule) |
| `src/interconnect/` | Bus decode and arbiter (submodule) |
| `src/` | RAM, ROM, GPIO, debug module, JTAG, SoC and FPGA top |
| `test/` | Testbenches and test programs (submodule) |
| `docs/linux_guide/index.html` | Diagrams, bug details and roadmap. It describes the chip as it was before the December 2026 clean-up |

Clone with `git clone --recurse-submodules`, or run `git submodule update --init` after a pull.

**Working on it?** Read `AGENTS.md` (rules, also for AI agents), then `STATUS.md` (what is done and what is next), then the newest note in `docs/agents/handovers/`.

### State

Runs at 27 MHz on a Tang Nano 9K and passes the official `rv32ui` and `rv32mi` tests there, except five that need features we don't have yet. Next is moving every bus to Wishbone.

## Features
### Completed
- Hazard-free pipelined RISC-V (5 stages with data forwarding)
- Synthesisable System Verilog (more readable)
- Simple Bus Interface (easy to add more peripherals)
- JTAG Debug Transport
- JTAG Debug Module (GDB can load, step and set breakpoints)
- CLIT interrupts
- Precise traps, bus errors and misaligned accesses included
### In-progress
- Wishbone everywhere
### To-Do
- Interrupts from PLIC
- M extension (RISC-V spec.)
- AMO extension (RISC-V spec.)
- Branch prediction
- UART
- MMU

## JTAG Example
Example JTAG connection to SoC using RaspberryPi Zero as poor man's JTAG debugger

```shell
sudo openocd -f pi_jtag.cfg
```

```text
Open On-Chip Debugger 0.12.0+dev-01998-g744955e5b (2025-05-15-21:44)
Licensed under GNU GPL v2
For bug reports, read
	http://openocd.org/doc/doxygen/bugs.html
Info : Listening on port 6666 for tcl connections
Info : Listening on port 4444 for telnet connections
Info : BCM2835 GPIO JTAG/SWD bitbang driver
Info : clock speed 997 kHz
Info : JTAG tap: mychip.tap tap/device found: 0x1beef001 (mfg: 0x000 (<invalid>), part: 0xbeef, ver: 0x1)
```

## GCC Helpful Commands
1. See compiled/assembled code using non-pseudoinstruction (in `objdump`)
    ```
    --disassembler-options=no-aliases
    ```

```
riscv64-unknown-elf-objdump --disassembler-options=no-aliases -D test.elf
```

## OpenOCD and GDB common commands
### OpenOCD
```
jtag arp_init
irscan auto0.tap 0x11
drscan auto0.tap 41 0x04200000002

mdw 0x3000000C
mww 0xF0000000 0xDEADBEEF
halt
reset
reset halt
reg pc
step
```
### GDB
```
riscv64-unknown-elf-gdb -ex "target extended-remote localhost:3333"

```

- Make sure invalid access is errored
- Make sure invalid access size is errored
- Make sure no infinite loop in an FSM

## Misc
ChatGPT wasted 4 days of my life because it couldn't concatenate numbers.
```
iverilog -o sim concat.v && vvp sim
```

## Important
DTM has a version
DM has a version
both independently so OpenOCD may break if not correct in hardware

## Milestones

OpenOCD successfully examining my core

```text
debug_level: 1
Warn : [riscv.cpu] We won't be able to execute fence instructions on this target. Memory may not always appear consistent. (progbufsize=0, impebreak=0)
[riscv.cpu] Target successfully examined.
```

## Testing

`make test` runs everything, `make syn` builds the FPGA image. Both keep their output in `build/`. The separate commands are in `AGENTS.md` section 5.

To test an asm file, put it in `test/isa/`, write 1 to `tohost` when it is right (see `traps.S`) and run `test/run_riscv_tests.sh <name>`.

GDB on the simulated chip: `cd test && make opt-server`, then `openocd -f dpi_debug.cfg`, then `gdb -x debug.gdb`. It is slow, about half a second per memory access.