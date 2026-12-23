# Repro kit

`./run.sh` tests the RTL in this repo. Output stays in `build/repro`. It exits non-zero if anything fails, so it can go straight into CI.

- 600 random programs, compared with a small instruction set model in `fuzz.py`. `N=2000 ./run.sh` for more, `WORD_ONLY=1` without byte and halfword accesses.
- An interrupt at each of 56 cycles, and a debugger halt at each of 41 cycles. Nothing may hang, and no instruction or bus access may happen twice.

Not used any more: `candidate-*.patch` and `gowin_dpb*.sv`. The fixes are in the RTL now, in a better form.
