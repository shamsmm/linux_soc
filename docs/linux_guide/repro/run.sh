#!/usr/bin/env bash
# Random programs + interrupt and halt timing sweeps for rv_core.
#   ./run.sh            test the RTL in this repo
#   ./run.sh --core     the same copy with only the core patch
#   ./run.sh --fixed    test a temporary copy with the candidate patches applied
# WORD_ONLY=1 leaves out byte and halfword accesses (the Wave 1 gate, before S1 and S7 are fixed).
# Needs verilator 5, python3 and riscv64-unknown-elf binutils. Builds in a temp folder.
set -euo pipefail
K=$(cd "$(dirname "$0")" && pwd); R=$(cd "$K/../../.." && pwd); N=${N:-600}; J=${J:-4}
W=$(mktemp -d); trap 'rm -rf "$W"' EXIT
cp -r "$R/src" "$W/src"; cp "$R"/test/{memory_word,rom_wrapped,gpio_wrapped}.sv "$K"/*.s "$W/"
DPB=$K/gowin_dpb_model.sv
case "${1:-}" in --core|--fixed) patch -s -d "$W/src/rv_core" -p1 < "$K/candidate-rv_core.patch";; esac
if [ "${1:-}" = --fixed ]; then
  patch -s -d "$W" -p1 < "$K/candidate-memory_wrapped.patch"
  DPB=$K/gowin_dpb_byte_enable_model.sv
fi
C=$W/src/rv_core
CORE=$(ls "$C"/*.sv | grep -vE '/(instructions|bus_if_types_pkg|funct3)\.sv$')
verilator --binary --timing -j "$J" -Wno-fatal -Wno-lint -Wno-style --timescale 1ns/1ns "+incdir+$C" \
  --top-module tb --Mdir "$W/obj" -o simx "$C/bus_if_types_pkg.sv" "$C/instructions.sv" "$W/src/jtag.sv" "$W/src/dm.sv" \
  "$W/src/dtm_jtag.sv" $CORE "$W"/src/interconnect/*.sv "$W/src/soc.sv" "$W/src/memory_wrapped.sv" \
  "$W"/{memory_word,rom_wrapped,gpio_wrapped}.sv "$DPB" "$K/tb.sv" > "$W/build.log" 2>&1 || { cat "$W/build.log"; exit 2; }
for p in interrupt halt; do
  riscv64-unknown-elf-as -march=rv32i -mabi=ilp32 "$W/$p.s" -o "$W/$p.o"
  riscv64-unknown-elf-ld -melf32lriscv -Ttext=0x20000000 -e 0x20000000 "$W/$p.o" -o "$W/$p.elf"
  riscv64-unknown-elf-objcopy -O binary -j .text "$W/$p.elf" "$W/$p.bin"; python3 "$K/hex.py" "$W/$p.bin" "$W/$p.hex"
done
mkdir "$W/f"; python3 "$K/fuzz.py" gen "$N" "$W/f"
ls "$W"/f/*.hex | xargs -P"$J" -I{} timeout 20 "$W/obj/simx" +hex={} +mode=run +N=2000 | grep '^R' > "$W/f/out"
fail=0; echo "Random programs:"; python3 "$K/fuzz.py" cmp "$W/f" | tee "$W/sum"
grep -q "programs $N mismatching 0\$" "$W/sum" || fail=1
sweep(){ # name mode from to : expect x5=4 and x20=0x111
  seq "$3" "$4" | xargs -P"$J" -I{} timeout 20 "$W/obj/simx" "+hex=$W/$1.hex" "+mode=$2" +C={} +N=600 | grep '^R' |
    awk -v n="$1" -v want=$(($4-$3+1)) '$23!="00000111"{h++;next} $8!="00000004"{d++} END{printf "%s sweep: %d points, %d hung, %d ran an instruction twice\n",n,NR,h,d; exit (NR!=want||h||d)}' || fail=1; }
sweep interrupt irq 20 75; sweep halt halt 20 60
exit $fail
