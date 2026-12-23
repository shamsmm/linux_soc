# Status

The master status file. If anything else disagrees with it, this file wins, except the code itself.
Bug details are in `docs/linux_guide/index.html`. Whether a bug is fixed is tracked **here only**.

**Last updated:** 2026-12-23 · **Now:** clean-up of existing bugs, waiting for review · **RTL state:** passes all tests in simulation, and riscv-tests and GDB on the board

## Waiting for a human

Agents: add questions here and do not act on them. Humans: write the answer and your name.

| # | Question | Answer |
|---|---|---|
| Q1 | Who takes lane A (core) and who takes lane B (platform)? | |
| Q2 | Do you both agree with the contracts C1 and C3 to C6? | |
| Q3 | An agent wrote `docs/linux_guide/repro/candidate-rv_core.patch` before the human-first rule existed. It includes design choices (S14, S15, S16, D1). Use it, or fix those bugs yourselves and keep the patch as an answer key? | Shams, 2026-12-22: AI fixes all existing bugs first. Humans first again after that |
| Q6 | Review the clean-up on branch `fix/wave1` (here and in the three submodules). May it be committed? | Shams, 2026-12-23: commit and push everything. Nobody has recorded a review yet, so the tasks stay in `review` |
| Q7 | Delete files that nothing uses any more? `test/memory.sv`, `memory_word.sv`, `memory_wrapped.sv`, `rom_wrapped.sv`, `gpio_wrapped.sv`, and in `docs/linux_guide/repro/` the two `candidate-*.patch` and two `gowin_dpb*.sv` | |
| Q4 | Is the wave order below right? An agent proposed it. | |
| Q5 | Keep or delete the three untracked screenshots in `docs/`? | Committed with "commit all", Shams, 2026-12-23 |

## Decided by humans

| Date | Decision | Who |
|---|---|---|
| 2026-12-22 | Use Wishbone everywhere | Shams |
| 2026-12-22 | Humans first: agents do only spec-decided donkey work without asking | Shams |
| 2026-12-22 | Before that: agents fix all existing bugs. Humans first resumes when the ground is clear | Shams |
| 2026-12-22 | All testing and simulation happens inside this repo, never in temp folders | Shams |

## In progress

Claim a task here before you start.

| Task | Lane | Who | Since | Branch |
|---|---|---|---|---|
| Clean-up of existing bugs, in review | A and B | Claude Code | 2026-12-22 | `fix/wave1` |

## Waves

States: `todo`, `doing`, `blocked`, `review`, `done`. Only a human sets `done`.

"Human first" means that the fix needs a design choice. "Spec" means that the spec gives one answer, so an agent may do it if the work is also mechanical.

### Kickoff

| Task | Lane | Kind | State |
|---|---|---|---|
| Answer Q1 to Q4 | both | human first | todo |
| Run the repro kit on both machines | both | spec | todo |
| Add riscv-tests (T1) | B | spec | review |

### Wave 1: fix today's bugs (clean-up by AI)

| Task | Lane | State |
|---|---|---|
| Core hangs and double execution: S14, S15, S16 | A | review |
| ALU, branches, load extension: S8, S9, S10, S17, S18 | A | review |
| Misaligned accesses trap: S19 | A | review |
| Trap entry and return: S2, S3, S4, S5, S6, L9 | A | review |
| Decoding and unknown CSRs: L1, L2, L6, L7, O3 (`mul` now traps) | A | review |
| ebreak, single-step, debugger registers: L8, D1, D2 | A | review |
| Register file into SSRAM | A | review |
| Byte and halfword memory accesses: S1, S7 | B | review |
| Bus errors, end of the RAM and ROM windows: S13, S20 | B | review |
| System bus access of the debugger: D3, D4, D5, D6, D7 | B | review |
| Debugger reset, JTAG: S12, D8, D9, D10, D11 | B | review |
| 64-bit timer, software interrupt: O9 | B | review |
| GPIO synchronizers, clock constraints: S21, B4 | B | review |
| Tests: T1, T2, T3, T6, T7 | B | review |
| Build: B5, B6 | B | review |

**Gate:** all of `make test` passes, `make syn` meets timing, GDB can load, step and read registers, and it runs on the board. All met, waiting for human review.

### Later

| Wave | Lane A | Lane B | State |
|---|---|---|---|
| 2: Wishbone | Core ports | Interconnect, slaves, debug master | todo |
| 3 | M and A extensions: L3, L5, T4 | Memory map, UART, simulated RAM | todo |
| MMU decision | Measure area | Try a nommu kernel | todo |
| 4 | Privilege modes, counters, CSRs: L4 | PLIC, Linux in QEMU, PSRAM test: S11 | todo |
| 5 | MMU: T5 | Caches, clocks | todo |
| 6 | Linux boot, together | Linux boot, together | todo |

Split a wave into tasks here when it starts.

## Last measured

| What | Result | Date | Where |
|---|---|---|---|
| Random programs | 0 of 600 wrong (457 before the clean-up) | 2026-12-22 | simulation |
| Interrupt and halt timing | 0 of 56 and 0 of 41 wrong (12 and 17 before) | 2026-12-22 | simulation |
| riscv-tests rv32ui and rv32mi, plus `traps` | 55 of 55. Skipped: `ma_data`, `zicntr`, `instret_overflow`, `breakpoint`, `pmpaddr` (features we don't have) | 2026-12-22 | simulation |
| FPGA top through JTAG pins | pass | 2026-12-22 | simulation |
| **On the board** (Tang Nano 9K, Shams): riscv-tests rv32ui and rv32mi, plus `traps` | 55 of 55 | 2026-12-23 | board |
| **On the board**: GDB load, breakpoints, `next`, `stepi`, `finish`, writing variables | pass | 2026-12-23 | board |
| Open-source build (Yosys, nextpnr) | 59% logic, 38.9 MHz | 2026-12-23 | nextpnr |
| Logic, CLS, block RAM | 4,886 of 8,640 (57%), 69%, 11 of 26 | 2026-12-22 | Gowin 1.9.10.03 Education |
| Highest core clock | 27.2 MHz, runs at 3.375 MHz | 2026-12-22 | Gowin timing report |
| Logic used, before | 5,350 of 8,640 (62%) | 2025-10-28 | Gowin 1.9.11, older RTL |
