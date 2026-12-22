# Bug review, roadmap and agent rules

- Date: 2026-12-22
- From (person or agent): Claude Code, working with Shams
- Lane and task: shared, before kickoff
- State: RTL simulates. The repro kit fails, as expected

## Done

- Checked the 26 bugs in the original guide and found 27 more. Details are in `docs/linux_guide/`.
- Wrote the repro kit and two candidate patches. **They are not applied.**
- Committed older work locally: 5 commits here and 3 in `test`. Not pushed.
- Wrote the rules, contracts and status files.

## Test results

See "Last measured" in `STATUS.md`. All of it is simulation with a model of the Gowin RAM. Nothing was tested on the board.

## Uncommitted files

- This repo: `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `STATUS.md`, `docs/agents/`, `docs/linux_guide/` and three screenshots in `docs/`
- Submodules: none

## Decided by a human

Shams: use Wishbone everywhere, and humans first.

## Waiting for a human

Q1 to Q5 in `STATUS.md`.

## Tried and failed

- The memory patch cannot be used on the FPGA as it is. The Gowin RAM must be regenerated with byte enables first.
- `riscv64-unknown-elf-gcc` on Shams's machine does not accept `-march=rv32i_zicsr`. Use `rv32i`.

## Next step

A human answers Q1 to Q4.
