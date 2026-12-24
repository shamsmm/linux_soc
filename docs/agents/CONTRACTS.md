# Contracts

A contract is what one lane may rely on from the other. While a contract is **agreed**, following it counts as "decided by the spec" in `AGENTS.md`. A **proposed** contract does not: ask first.

**To change one:** a human from each lane must agree. Then update this file, add a line to the log at the bottom, and only then change the code.

| # | Contract | State |
|---|---|---|
| C1 | Lanes and file ownership | Proposed |
| C2 | Bus used today | In use |
| C3 | Wishbone | Proposed. The humans have chosen Wishbone, but not these details |
| C4 | Memory map | Today's map in use, target proposed |
| C5 | Traps between core and platform | Proposed |
| C6 | Specs we follow | Proposed |

## C1: Lanes

- **A, core:** `src/rv_core/`, except `clint.sv` and `bus_if.sv`.
- **B, platform:** `src/interconnect/`, `src/*.sv`, `src/rv_core/clint.sv`, `test/`.
- **Shared, both humans approve:** `src/rv_core/bus_if.sv`, `src/rv_core/bus_if_types_pkg.sv`, the ports of `src/soc.sv`, the memory map and this file.

To change a file in the other lane, ask its owner.

## C2: Bus used today

`master_bus_if` and `slave_bus_if` in `src/rv_core/bus_if.sv`.

- A master raises `breq` and keeps it up until it is done. It starts only while it has `bgnt`. The core and the debug module share the D-bus, the core wins a tie.
- `bstart` marks the start of a transfer. `addr`, `wdata`, `tsize` and `ttype` stay stable until the answer.
- The slave answers with `bdone`, and with `rdata` in the same cycle for a read, or with `berror`. Nothing changes on `berror`. Every access gets an answer: the interconnect gives `berror` for unmapped addresses.
- Bytes and halfwords are always in the low bits of `wdata` and `rdata`. The slave moves them to their place.
- Masters check alignment, a misaligned access never reaches the bus.
- `ss` comes from `addr[31:28]`. The slave checks the rest of the address. The CLINT takes only word accesses.
- Only the I-bus reaches the ROM, so loads cannot read it.

This bus is replaced in Wave 2. Do not extend it.

## C3: Wishbone (proposed)

1. Wishbone B4, classic cycles, 32-bit address and data, 8-bit granularity. No pipelined mode. **Open, see Q9 in `STATUS.md`:** this limits fetching to one instruction every two cycles.
2. `SEL[3:0]` picks the bytes. The master puts store data on the right lanes, and picks and extends load data.
3. The master holds `CYC`, `STB`, `ADR`, `DAT`, `SEL` and `WE` stable until `ACK` or `ERR`. A slave may take any number of cycles.
4. A slave changes state only when `CYC`, `STB` and `WE` are all high, once per `ACK`.
5. Every access ends in `ACK` or `ERR`. The interconnect answers `ERR` for unmapped addresses.
6. Masters: fetch, load/store and debug module. A page-table walker would share the load/store port inside the core.
7. The arbiter switches masters only when `CYC` is low. An atomic holds `CYC` across its read and write.
8. Single accesses at first. Bursts (`CTI`/`BTE`) come with the caches, for line fills only.
9. Interrupts and the `fence.i` flush are separate wires.

## C4: Memory map

| Block | Today | Target (proposed, same as QEMU `virt`) |
|---|---|---|
| Boot ROM | `0x2000_0000` | `0x0000_1000` |
| CLINT | `0xE200_0000` | `0x0200_0000` |
| PLIC | not built, `0xD000_0000` gives `berror` | `0x0C00_0000` |
| UART | none | `0x1000_0000` |
| GPIO | `0x3000_0000` | `0x1000_1000` |
| RAM | `0xF000_0000`, 16 KB | `0x8000_0000` |

## C5: Traps (proposed)

- Bus errors become access faults: cause 1 for fetch, 5 for load, 7 for store. The faulting address goes in `mtval`.
- The core checks alignment before it starts an access. Misaligned accesses never reach the bus.
- Interrupt inputs are level signals. The source holds the line until software clears it.

## C6: Specs we follow (proposed)

- RISC-V Unprivileged ISA: RV32I now, M, A, Zicsr and Zifencei later
- RISC-V Privileged ISA: M mode now, S, U and Sv32 only if the MMU decision is yes
- RISC-V Debug Specification 0.13.2, which is what `dmstatus.version = 2` announces
- IEEE 1149.1 for JTAG
- Wishbone B4

Known violations are bugs with an ID in the guide. A deliberate departure needs a human's yes and a line in the log.

## Log

| Date | Change | Agreed by |
|---|---|---|
| 2026-12-22 | First draft | Nobody yet |
| 2026-12-24 | C3 rule 1 marked as an open question (Q9) | Nobody yet |
| 2026-12-22 | C2 and C4 describe the bus after the bug clean-up. The code already follows C5 | Nobody yet, part of Q6 |
