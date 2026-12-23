mem 0xF0000000 0xF0003FFF rw
set mem inaccessible-by-default off

target extended-remote :3333

monitor reset halt
file test/test.elf
load

echo "Debug environment ready!\n"