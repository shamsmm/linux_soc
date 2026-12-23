 la x31,h
 csrw mtvec,x31
 li x10,0xF0000200
 sw x10,0(x10)
 li x11,128
 csrw mie,x11
 csrwi mstatus,8
 addi x5,x5,1
 addi x5,x5,1
 addi x5,x5,1
 addi x5,x5,1
 lw x10,0(x10)
 lw x11,0(x10)
 lw x10,0(x10)
 lw x12,0(x10)
 li x20,0x111
1: j 1b
 .align 2
h: addi x30,x30,1
 mret
