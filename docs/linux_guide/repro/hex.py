import sys,struct
b=open(sys.argv[1],'rb').read(); b+=b'\0'*(-len(b)%4)
w=[i[0] for i in struct.iter_unpack('<I',b)]
open(sys.argv[2],'w').write('\n'.join('%08x'%x for x in w+[0x6f]*(256-len(w))))
