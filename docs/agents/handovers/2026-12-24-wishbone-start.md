# Ready to start Wishbone (Wave 2)

- Date: 2026-12-24
- From (person or agent): Claude Code, working with Shams
- Lane and task: A core speed (in review), then both lanes for Wave 2
- State: builds, tests pass in simulation. On the board, everything but `src/top.sv` passes too

## Done since the last note

- `src/rv_core/rv_core.sv`: trap and flush signals are combinational instead of falling-edge flops. No logic runs on the falling edge of `clk` any more, keep it that way.
- `src/rv_core/rv_core.sv`: branches have their own comparator (`br_eq`, `br_lt`, `br_ltu`). The `carry`, `negative`, `zero` and `overflow` outputs of the ALU have no users now.
- `src/top.sv` and `src/linux_soc.sdc`: the core runs at 27 MHz, the divide-by-8 is gone.

## Test results

- `make test`: 55 of 55 programs, 0 of 600 random programs wrong, 0 of 56 and 0 of 41 timing points wrong, FPGA top passes.
- `make syn`: timing met at 27 MHz, 58% logic.
- Board: 55 of 55 at 27 MHz and at 40.5 MHz. At 45 MHz only some layouts work, so stay at 27.
- Not run: `src/top.sv` itself on the board (it was tested through a JTAG wrapper), and GDB on the board since the speed changes.

## Uncommitted files

None. All on `fix/wave1`, here and in the submodules (`src/interconnect` and `test` did not change).

## Decided by a human

Shams: Wishbone everywhere, both speed changes, commit, push and move on to Wishbone. Wave 2 is new design work, so `AGENTS.md` section 1 applies: humans choose, agents bring options.

## Waiting for a human

- **Q1:** who takes the core and who takes the platform?
- **Q2:** do you both agree with C3 in `docs/agents/CONTRACTS.md`?
- **Q9:** how should the core fetch? An instruction now takes at least two cycles to fetch, because block RAM answers one cycle after the request (states `AD` and `DO` in `src/rom_wrapped.sv`). Simple code measured 2.4 cycles per instruction.

| Option for Q9 | Fetch rate | Cost |
|---|---|---|
| Classic cycles, as C3 says now | one per 2 cycles | simplest |
| Classic, plus incrementing bursts (`CTI`) for fetch | one per cycle until a branch | memory counts addresses, a flush has to end the burst |
| Pipelined mode (`STALL`) | one per cycle | the core must drop answers still on their way after a flush, and every slave must follow the new handshake |

## Where the bus is today

| Lane | Files |
|---|---|
| Shared | `src/rv_core/bus_if.sv`, `src/rv_core/bus_if_types_pkg.sv`, `src/soc.sv` |
| A | `src/rv_core/rv_core.sv`: "PC and I-bus interface", "D-bus interface", the `MA/WB` stage and the load data in `WB` |
| B | `src/interconnect/`, `src/memory_wrapped.sv`, `src/rom_wrapped.sv`, `src/gpio_wrapped.sv`, `src/rv_core/clint.sv`, "D-bus" in `src/dm.sv` |

The rule behind it is C2. The bug guide describes the chip before the clean-up, so trust `STATUS.md` for what is fixed.

## Tried and failed

- Registering the timer compare in `clint.sv` did not raise the clock limit by itself. Leave it until it is the slowest path.
- nextpnr reported 42 to 58 MHz for builds that failed at 40.5 MHz on the board. Use Gowin's report or the board.

## Next step

Both of you answer Q1, Q2 and Q9 in `STATUS.md`. Then write the Wishbone interface in `src/rv_core/bus_if.sv` together, because both lanes depend on it.
