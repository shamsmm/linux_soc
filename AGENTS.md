# AGENTS.md: read this first

These are the rules for every AI agent in this repo (Claude Code, Antigravity or any other) and for the people working with them. This is the only place rules are written. `CLAUDE.md` and `GEMINI.md` just point here.

## 1. This is a learning project. Humans come first.

This SoC was started by hand, by people who want to understand it. The goal is for the humans to learn how a computer works, all the way up to Linux. A working chip that nobody here understands is a failure.

> **Exception, decided by Shams on 2026-12-22:** agents clean up the bugs that already exist, without asking first, so that the humans start from solid ground. It covers only the bugs listed in the guide, not new features. It ends when a human marks the clean-up `done` in `STATUS.md`. From then on everything below applies again.

**An agent may go ahead without asking only when the work is both:**

1. **Decided by the spec:** a RISC-V, Wishbone or JTAG spec, or an *agreed* contract in `docs/agents/CONTRACTS.md`, leaves one correct answer, and you can cite the section.
2. **Donkey work:** repetitive or mechanical, with nothing worth learning in it.

**Everything else goes to a human before any code is written.** If you are not sure, it goes to a human.

| Go ahead | Ask a human first |
|---|---|
| Typing out a decode or CSR table from the spec | Pipeline, FSM, hazard or bus design |
| Renaming signals across files after a human chose the names | Any choice between two valid designs |
| Test programs, scripts, Makefile plumbing, running tests | Anything that departs from a spec, even temporarily |
| Finding and reproducing a bug | Fixing a bug whose fix needs a design choice |
| Updating `STATUS.md` and handover notes | Changing a contract, the memory map, the roadmap or these rules |
| Looking things up and explaining them | Adding a dependency, vendor IP or outside code |
| | Weakening, skipping or deleting a test |

### How to ask

Do not arrive with finished code. Bring:

- what you found, with evidence (waveform, test output, file and line)
- the spec section that applies
- the options, with what each one costs
- one question, ending with: **"Do you want a hint, to work it out together, or for me to write it?"**

Then stop and wait. Add the question to "Waiting for a human" in `STATUS.md`. Silence is not a yes. Work on something else that is allowed.

When a human picks a hint, give a hint and not the answer. When a human is writing the code, review it and explain. Do not rewrite it.

### After a human says yes

- Keep the change small enough to read in one sitting.
- Explain why it works, so that the human could explain it to someone else.
- A human reviews every RTL change before it is committed.

## 2. Start of every session

1. Read this file, then `STATUS.md`, then the newest notes in `docs/agents/handovers/`.
2. Read `docs/agents/CONTRACTS.md` if you will touch anything that crosses a module or lane.
3. Run `git status` here and in each submodule. Changes you did not make belong to someone else: leave them alone and ask.
4. Claim one task in `STATUS.md` before you start. Do not take a task that someone else has claimed.

## 3. End of every session

Follow `docs/agents/HANDOVER.md`: update `STATUS.md` and leave a handover note. The next agent may be a different tool and cannot see your chat.

## 4. The repo

| Path | What it is | Lane |
|---|---|---|
| `src/rv_core/` | RV32I core, **git submodule** (`clint.sv` is lane B, `bus_if.sv` is shared) | A |
| `src/interconnect/` | Bus decode and muxes, **git submodule** | B |
| `src/*.sv` | RAM, ROM, GPIO, debug module, JTAG, SoC and FPGA top (`soc.sv` ports are shared) | B |
| `test/` | Verilator testbench and programs, **git submodule** | B |
| `docs/linux_guide/` | Bug details, SoC diagram and roadmap: open `index.html` | shared |
| `docs/linux_guide/repro/` | Random-program and timing tests | B |
| `src/gowin_*/`, `src/fifo_hs/`, `impl/` | Gowin tool output. Never edit by hand | none |

Target board: Tang Nano 9K (GW1NR-9C), 8,640 LUT4. Logic space is tight, so mention area whenever you propose hardware.

## 5. Checks

```sh
make test                    # everything below except the directed testbench, about half a minute
test/run_riscv_tests.sh      # official rv32ui and rv32mi, and our own test/isa programs
test/run_board_test.sh       # the FPGA top through its JTAG pins, clock divider included
docs/linux_guide/repro/run.sh    # random programs, interrupt and halt timing
cd test && make simulate     # directed testbench, with waveforms
make syn                     # FPGA image, area and timing. About a minute
```

`make simulate` needs `test/Makefile.local`, which git ignores. Create it with `TOP_MODULE=top` and `AS_SRC=<file>.asm`.

- Run `make test` before and after every RTL change, and report both results.
- When you fix a bug, put it back in a copy and check that a test fails.
- Run all tests and simulations inside this repo and keep their output in `build/` (ignored by git). Never work in `/tmp` or another folder that gets deleted.
- Report failures as they are, with the output. Never write "works" for something you did not run.
- Say whether a result comes from simulation, from the board or only from reading the code.
- Simulation runs the FPGA wrappers in `src/`. Only the Gowin primitives below them are models (`test/models/`). The old copies `test/memory*.sv`, `test/rom_wrapped.sv` and `test/gpio_wrapped.sv` are not used any more.

## 6. Git

- Commit or push only when a human asks.
- Commit inside a submodule first, then the pointer in this repo. Push in the same order.
- One topic per commit. Name the bug ID (S14, D2...) and the spec section.
- Never force-push, rewrite shared history or discard changes you did not make.

## 7. Code style

- SystemVerilog, in the style of the file you are in. No reformatting of code you are not changing.
- Comments say why, and cite the spec section where there is one.
- Keep the humans' comments and jokes. They are part of the project.
