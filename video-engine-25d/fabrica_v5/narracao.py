"""Gera a narracao continua, corta pausas mortas e grava tempos por batida e palavra."""
import asyncio, json, re, subprocess, sys, unicodedata, wave
from pathlib import Path
import numpy as np, edge_tts
import os; A=Path(__file__).parent; B=A/os.environ['PASTA'] if os.environ.get('PASTA') else A; SR=48000; PAUSA=0.13
(B/'audio').mkdir(parents=True,exist_ok=True); r=json.loads((B/'roteiro.json').read_text('utf8'))
ff=sys.argv[1] if len(sys.argv)>1 else 'ffmpeg'
texto=' '.join(b['fala'] for b in r['batidas'])
async def syn():
    w=[]
    with open(B/'audio/bruta.mp3','wb') as f:
        async for c in edge_tts.Communicate(texto.replace('MAGMA','magma').replace('TUDO','tudo').replace('VERDADE','verdade'),r['voz'],rate=r['ritmo'],boundary='WordBoundary').stream():
            if c['type']=='audio': f.write(c['data'])
            elif c['type']=='WordBoundary': w.append([c['text'],c['offset']/1e7,(c['offset']+c['duration'])/1e7])
    return w
for k in range(4):
    try: W=asyncio.run(syn()); break
    except Exception as e: print('tts',e)
raw=subprocess.run([ff,'-v','error','-i',str(B/'audio/bruta.mp3'),'-f','s16le','-ac','1','-ar',str(SR),'-'],capture_output=True).stdout
x=np.frombuffer(raw,np.int16).astype(np.float32)/32768
h=SR//100; n=len(x)//h; db=20*np.log10(np.sqrt((x[:n*h].reshape(n,h)**2).mean(1))+1e-6); q=db<-38
keep=np.ones(n,bool); i=0
while i<n:
    if q[i]:
        j=i
        while j<n and q[j]: j+=1
        lim=0 if i==0 or j==n else int(PAUSA*100)
        if j-i>lim: keep[i+lim//2:j-(lim-lim//2)]=False
        i=j
    else: i+=1
y=x[:n*h].reshape(n,h)[keep].ravel(); cum=np.concatenate([[0],np.cumsum(keep)])/100
mp=lambda t:float(np.interp(t*100,np.arange(n+1),cum))
W=[[a,mp(s),mp(e)] for a,s,e in W]
norm=lambda s:re.sub(r'\W','',unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower())
# casa por posicao de caractere (tolera o TTS juntar ou trocar palavras)
import difflib
A=''.join(norm(w[0]) for w in W); TA=[]
for w in W:
    m=max(1,len(norm(w[0]))); TA+=[w[1]+(w[2]-w[1])*i/m for i in range(len(norm(w[0])))]
TA.append(W[-1][2]); toks=[t for b in r['batidas'] for t in b['fala'].split()]; T=''.join(map(norm,toks))
px,py=[0],[0]
for o in difflib.SequenceMatcher(None,T,A,False).get_matching_blocks():
    if o.size>1: px+=[o.a+.001,o.a+o.size]; py+=[o.b,o.b+o.size]
pos=lambda c:float(np.interp(np.interp(c,px,py),range(len(TA)),TA)); c=0
for b in r['batidas']:
    b['palavras']=[]
    for tok in b['fala'].split():
        b['palavras'].append([tok,round(pos(c+.01),3),round(pos(c+len(norm(tok))-.01),3)]); c+=len(norm(tok))
k=f"{len(T)} letras / {len(A)}"
bs=r['batidas']
for b in bs: b['ini']=b['palavras'][0][1]
bs[0]['ini']=0
for a,c in zip(bs,bs[1:]): a['fim']=c['ini']
bs[-1]['fim']=r['duracao']=round(len(y)/SR+0.05,3)
y/=max(1e-6,abs(y).max())/0.9
with wave.open(str(B/'audio/voz.wav'),'wb') as f: f.setnchannels(1);f.setsampwidth(2);f.setframerate(SR);f.writeframes((y*32767).astype(np.int16).tobytes())
(B/'tempos.json').write_text(json.dumps(r,ensure_ascii=False,indent=1),'utf8')
print('bruta',round(len(x)/SR,1),'final',r['duracao'],'palavras casadas',k,len(W))
for b in bs: print(b['id'],b['ini'],b['fim'])
