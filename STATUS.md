# Status

The master status file. If anything else disagrees with it, this file wins, except the code itself.
Bug details are in `docs/linux_guide/index.html`. Whether a bug is fixed is tracked **here only**.

**Last updated:** 2026-12-22 · **Now:** Kickoff · **RTL state:** simulates, but fails the repro kit

## Waiting for a human

Agents: add questions here and do not act on them. Humans: write the answer and your name.

| # | Question | Answer |
|---|---|---|
| Q1 | Who takes lane A (core) and who takes lane B (platform)? | |
| Q2 | Do you both agree with the contracts C1 and C3 to C6? | |
| Q3 | An agent wrote `docs/linux_guide/repro/candidate-rv_core.patch` before the human-first rule existed. It includes design choices (S14, S15, S16, D1). Use it, or fix those bugs yourselves and keep the patch as an answer key? | |
| Q4 | Is the wave order below right? An agent proposed it. | |
| Q5 | Keep or delete the three untracked screenshots in `docs/`? | |

## Decided by humans

| Date | Decision | Who |
|---|---|---|
| 2026-12-22 | Use Wishbone everywhere | Shams |
| 2026-12-22 | Humans first: agents do only spec-decided donkey work without asking | Shams |

## In progress

Claim a task here before you start.

| Task | Lane | Who | Since | Branch |
|---|---|---|---|---|
| | | | | |

## Waves

States: `todo`, `doing`, `blocked`, `review`, `done`. Only a human sets `done`.

"Human first" means that the fix needs a design choice. "Spec" means that the spec gives one answer, so an agent may do it if the work is also mechanical.

### Kickoff

| Task | Lane | Kind | State |
|---|---|---|---|
| Answer Q1 to Q4 | both | human first | todo |
| Run the repro kit on both machines | both | spec | todo |
| Add riscv-tests (T1) | B | spec | todo |

### Wave 1: fix today's bugs

| Task | Lane | Kind | State |
|---|---|---|---|
| Core hangs and double execution: S14, S15, S16 | A | human first | todo |
| ALU, branches, load extension: S8, S9, S10, S17, S18 | A | spec | todo |
| Misaligned accesses: S19 | A | human first | todo |
| Trap entry and return: S2, S3, S4, S5, S6, L9 | A | human first | todo |
| Decoding: L1, L2, L6, O3 | A | spec | todo |
| ebreak and single-step: L8, D1 | A | human first | todo |
| Debugger register numbers: D2 | A | spec | todo |
| Register file into SSRAM, to save area | A | human first | todo |
| Tests: T2, T3, T6, T7 | B | human first for T3, spec for the rest | todo |
| Debugger reset stops the clock: S12 | B | human first | todo |
| Debug and JTAG: D8, D9, D10 | B | spec | todo |
| Build: B5, B6 | B | human first | todo |

**Gate:** `WORD_ONLY=1 run.sh` shows 0 failures on the real RTL. rv32ui-p passes, except the byte and halfword memory tests. GDB can step and read registers.

### Later

| Wave | Lane A | Lane B | State |
|---|---|---|---|
| 2: Wishbone | Core ports | Interconnect, slaves, debug master: S1, S7, S13, D3 to D7 | todo |
| 3 | M and A extensions: L3, L5, T4 | Memory map, CLINT, UART, simulated RAM: O9, S20 | todo |
| MMU decision | Measure area | Try a nommu kernel | todo |
| 4 | Privilege modes, CSRs: L4, L7 | PLIC, Linux in QEMU, PSRAM test: S11 | todo |
| 5 | MMU: T5 | Caches, clocks: B4, D11, S21 | todo |
| 6 | Linux boot, together | Linux boot, together | todo |

Split a wave into tasks here when it starts.

## Last measured

| What | Result | Date | Where |
|---|---|---|---|
| Random programs, current RTL | 457 of 600 wrong | 2026-12-22 | simulation |
| Interrupt timing, current RTL | 8 of 56 hang, 4 run an instruction twice | 2026-12-22 | simulation |
| Halt timing, current RTL | 13 of 41 hang, 4 run an instruction twice | 2026-12-22 | simulation |
| Same tests, copy with both candidate patches | 0 failures | 2026-12-22 | simulation |
| Logic used | 5,350 of 8,640 (62%) | 2025-10-28 | Gowin report, older than the current RTL |
