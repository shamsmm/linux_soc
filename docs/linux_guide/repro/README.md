# Repro kit

`./run.sh` tests the RTL in this repo. `./run.sh --fixed` tests a temporary copy with the candidate patches.
`WORD_ONLY=1 ./run.sh --core` is the Wave 1 gate: only the core patch, and no byte or halfword accesses.
It exits non-zero if anything fails, so it can go straight into CI.

- `candidate-rv_core.patch`: covers S8-S10, S14-S18, D1, D2 and part of S2. Apply inside `src/rv_core` with `patch -p1`.
- `candidate-memory_wrapped.patch`: covers S1 and S7. **Not ready for the FPGA:** it needs a Gowin RAM regenerated with byte enables. Here it runs against a simulation model.

Traps, CSRs, the debug module and the bus errors are not fixed by these patches.
