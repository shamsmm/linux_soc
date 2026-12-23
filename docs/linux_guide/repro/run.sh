#!/usr/bin/env bash
# Random programs + interrupt and halt timing sweeps for rv_core, on the RTL in this repo.
# N=600 programs, J=4 jobs. WORD_ONLY=1 leaves out byte and halfword accesses.
# Needs verilator 5, python3 and riscv64-unknown-elf binutils. Output stays in build/repro.
set -euo pipefail
K=$(cd "$(dirname "$0")" && pwd); R=$(cd "$K/../../.." && pwd); N=${N:-600}; J=${J:-4}
W=${W:-$R/build/repro}; mkdir -p "$W/f"
"$R/test/build_sim.sh" tb "$W/obj" "$K/tb.sv"
for p in interrupt halt; do
  riscv64-unknown-elf-as -march=rv32i -mabi=ilp32 "$K/$p.s" -o "$W/$p.o"
  riscv64-unknown-elf-ld -melf32lriscv -Ttext=0x20000000 -e 0x20000000 "$W/$p.o" -o "$W/$p.elf"
  riscv64-unknown-elf-objcopy -O binary -j .text "$W/$p.elf" "$W/$p.bin"; python3 "$K/hex.py" "$W/$p.bin" "$W/$p.hex"
done
python3 "$K/fuzz.py" gen "$N" "$W/f"
seq 0 $((N-1)) | xargs -P"$J" -I{} timeout 20 "$W/obj/sim" "+hex=$W/f/{}.hex" +mode=run +N=2000 | grep '^R' > "$W/f/out"
fail=0; echo "Random programs:"; python3 "$K/fuzz.py" cmp "$W/f" | tee "$W/sum"
grep -q "programs $N mismatching 0\$" "$W/sum" || fail=1
sweep(){ # name mode from to : expect x5=4, x20=0x111 and 5 bus accesses
  seq "$3" "$4" | xargs -P"$J" -I{} timeout 20 "$W/obj/sim" "+hex=$W/$1.hex" "+mode=$2" +C={} +N=600 | grep '^R' |
    awk -v n="$1" -v want=$(($4-$3+1)) '$23!="00000111"{h++;next} $8!="00000004"||$NF!="acc=5"{d++} END{printf "%s sweep: %d points, %d hung, %d ran an instruction or bus access twice\n",n,NR,h,d; exit (NR!=want||h||d)}' || fail=1; }
sweep interrupt irq 20 75; sweep halt halt 20 60
exit $fail
