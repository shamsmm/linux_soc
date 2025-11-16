mem 0xF0000000 0xF0000FFF rw
set mem inaccessible-by-default off

target remote :3333

monitor reset halt
file test/test.elf
load

echo "Debug environment ready!\n"