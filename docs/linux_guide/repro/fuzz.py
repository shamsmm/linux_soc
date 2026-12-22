import random,sys,struct
import os
WORD=os.environ.get('WORD_ONLY')=='1'  # skip byte/halfword accesses (S1, S7)
M=0xffffffff
def s(x): return x-(1<<32) if x>>31 else x
def R(f7,b,a,f3,d,op): return f7<<25|b<<20|a<<15|f3<<12|d<<7|op
def gen(seed):
    r=random.Random(seed); p=[]; n=60
    p+= [0xF00003B7|0]  # lui x7,0xF0000 (base)
    for d in range(8,16): p+=[ (r.getrandbits(20)<<12)|d<<7|0x37, R(0,0,d,0,d,0x13)|(r.getrandbits(12)<<20)]
    for i in range(n):
        k=r.choice(['op']*5+['imm']*4+['lw','lw','sw','sw','ls','ls','ss','ss','br','br','br','sh','beq','bne','jal','lui','auipc','jalr'])
        if WORD and k in('ls','ss'): k='lw'
        d,a,b=(r.randrange(8,16) for _ in range(3))
        if k=='op': p.append(R(0,b,a,r.choice([0,1,2,3,4,6,7]),d,0x33) if r.random()<.75 else R(0x20,b,a,0,d,0x33))
        elif k=='imm':
            f=r.choice([0,2,3,4,6,7,1,5]); im=r.getrandbits(12) if f not in(1,5) else r.getrandbits(5)
            p.append(im<<20|a<<15|f<<12|d<<7|0x13)
        elif k=='lw': p.append((r.randrange(16)*4)<<20|7<<15|2<<12|d<<7|3)
        elif k=='sw': o=r.randrange(16)*4; p.append((o>>5)<<25|b<<20|7<<15|2<<12|(o&31)<<7|0x23)
        elif k in('beq','bne'): o=r.choice([4,8,12]); p.append((o>>5)<<25|(b if r.random()<.6 else a)<<20|a<<15|(k=='bne')<<12|(o&30)<<7|0x63)
        elif k=='ls': f=r.choice([0,1,4,5]); p.append((r.randrange(64)&(~1 if f&1 else ~0))<<20|7<<15|f<<12|d<<7|3)
        elif k=='ss': f=r.choice([0,1]); o=r.randrange(64)&(~1 if f else ~0); p.append((o>>5)<<25|b<<20|7<<15|f<<12|(o&31)<<7|0x23)
        elif k=='br': o=r.choice([4,8,12]); p.append((o>>5)<<25|b<<20|a<<15|r.choice([4,5,6,7])<<12|(o&30)<<7|0x63)
        elif k=='sh': p.append(R(r.choice([0,0x20]),b,a,5,d,0x33) if r.random()<.5 else R(r.choice([0,0x20]),b,a,5,d,0x13))
        elif k=='jal': p.append((r.choice([4,8,12])//2)<<21|d<<7|0x6f)
        elif k=='lui': p.append(r.getrandbits(20)<<12|d<<7|0x37)
        elif k=='auipc': p.append(r.getrandbits(20)<<12|d<<7|0x17)
        elif k=='jalr': # auipc t; jalr d,12(t)
            t=d; p+=[0x13,0x13,t<<7|0x17, 12<<20|t<<15|d<<7|0x67, 0x13]
    p+=[0x13]*4+[0x6f]; return p
def iss(p):
    x=[0]*32; mem={}; pc=0x20000000; n=0
    while n<5000:
        i=p[(pc-0x20000000)//4]; n+=1
        if i==0x6f: break
        op=i&127; d=i>>7&31; f3=i>>12&7; a=x[i>>15&31]; b=x[i>>20&31]; im=s(i)>>20; nx=pc+4; v=None
        if op==0x37: v=i&0xfffff000
        elif op==0x17: v=pc+(i&0xfffff000)
        elif op in(0x13,0x33):
            o=im&M if op==0x13 else b; sh=o&31
            v=(s(a)>>sh) if f3==5 and i>>30&1 else [a-b if op==0x33 and i>>30&1 else a+o, a<<sh, int(s(a)<s(o)), int(a<o), a^o, a>>sh, a|o, a&o][f3]
        elif op==3:
            A=a+im&M; w=1<<(f3&3); v=sum(mem.get(A+j,0)<<8*j for j in range(w)); v=v-(1<<8*w) if f3<2 and v>>(8*w-1) else v
        elif op==0x23: 
            for j in range(1<<f3): mem[(a+((s(i)>>25)<<5|i>>7&31)&M)+j]=b>>8*j&255
        elif op==0x63:
            o=(i>>25&63)<<5|(i>>8&15)<<1
            if [a==b,a!=b,0,0,s(a)<s(b),s(a)>=s(b),a<b,a>=b][f3]: nx=pc+o
        elif op==0x6f: v=pc+4; nx=pc+((i>>21&1023)<<1)
        elif op==0x67: v=pc+4; nx=a+im&M&~1
        if v is not None and d: x[d]=v&M
        pc=nx&M
    return x
if sys.argv[1]=='gen':
    for k in range(int(sys.argv[2])):
        p=gen(k); open(f'{sys.argv[-1]}/{k}.hex','w').write('\n'.join('%08x'%w for w in p+[0x6f]*(256-len(p))))
else:
    bad=0;n=0
    for l in open(sys.argv[-1]+'/out'):
        if not l.startswith('R '): continue
        f=l.split(); k=int(f[1].split('/')[-1][:-4]); got=[0]+[int(v,16) for v in f[3:34]]; exp=iss(gen(k)); n+=1
        if got!=exp:
            bad+=1
            if bad<=4: print('MISMATCH',k,[(j,'%08x'%got[j],'%08x'%exp[j]) for j in range(32) if got[j]!=exp[j]], l.split('|')[1].strip())
    print('programs',n,'mismatching',bad)
