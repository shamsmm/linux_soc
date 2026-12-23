# Clean-up of the existing bugs

- Date: 2026-12-22
- From (person or agent): Claude Code, working with Shams
- Lane and task: A and B, Wave 1 plus the bus bugs
- State: builds, all tests pass in simulation. Later also on the board, see `2026-12-23-board.md`

## Done

All bugs of Wave 1 in `STATUS.md`, on branch `fix/wave1` here and in the three submodules. Where to start reading:

- `src/rv_core/rv_core.sv`, "Interrupts and Traps": everything is decided in write back. `resume_pc` is the oldest instruction that still has to run.
- `src/rv_core/csr.sv`: rewritten. Trap entry, debug entry and CSR writes are separate, and `mip` follows the interrupt lines.
- `src/interconnect/dbus_interconnect.sv`: one mux behind an arbiter, `berror` for unmapped addresses.
- `src/ram_dpb.sv`: the Gowin RAM blocks with a write enable per byte. Replaces the `Gowin_DPB` IP.
- `src/dtm_jtag.sv`: one bit crosses between the clocks in each direction, the data stays still meanwhile.
- `src/top.sv`: the debugger reset no longer stops the clock.

## Test results

See "Last measured" in `STATUS.md`. Eight old bugs were put back one at a time, and the tests caught each one.
`src/ram_dpb.sv` was compared with Gowin's own model of the block RAM: 20,000 random cycles, no difference.

## Uncommitted files

None. Everything was committed on `fix/wave1` on 2026-12-23, here and in the three submodules.

## Decided by a human

Shams: AI fixes the existing bugs first, then humans first again. All testing stays inside the repo.

## Waiting for a human

Q1, Q2, Q4 and Q7 in `STATUS.md`.

## Tried and failed

- Gowin 1.9.11: its licence has expired. `make syn` uses the Education edition, 1.9.10.03.
- The SiFive GDB 10.1 crashed on `next` with `target remote`. Use the system `gdb` and `extended-remote`.

## Still missing, not bugs

Counters (`mcycle`, `minstret`), triggers, vectored interrupts, PLIC, and reading the ROM with loads.

## Next step

Shams reviews the changes, then tries `build/gowin/impl/pnr/linux_soc.fs` on the board with OpenOCD.
