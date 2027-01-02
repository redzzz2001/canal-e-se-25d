"""Sintetiza efeitos + trilha original e mixa com a voz (a trilha abaixa quando ha fala)."""
import json,re,wave; from pathlib import Path; import numpy as np
import os; A=Path(__file__).parent; B=A/os.environ['PASTA'] if os.environ.get('PASTA') else A; SR=48000; ep=json.loads((B/'episodio.json').read_text('utf8')); tp=json.loads((B/'tempos.json').read_text('utf8')); D=tp['duracao']; N=int(D*SR); bat={b['id']:b for b in tp['batidas']}; rg=np.random.default_rng(7)
def quando(r):
    if isinstance(r,(int,float)): return r
    m=re.match(r'([a-z]+)(?:/(\d+))?([+-][\d.]+)?$',r); b=bat[m[1]]; return (b['palavras'][int(m[2])][1] if m[2] else b['ini'])+float(m[3] or 0)
T=lambda d:np.arange(int(d*SR))/SR
def filt(x,lo,hi):
    f=np.fft.rfftfreq(len(x),1/SR); g=1/(1+(lo/np.maximum(f,1))**4)/(1+(f/hi)**4); return np.fft.irfft(np.fft.rfft(x)*g,len(x))
def ru(d,lo,hi): x=filt(rg.standard_normal(int(d*SR)),lo,hi); return x/abs(x).max()
def env(n,a=.01,r=.1): t=np.arange(n)/SR; d=n/SR; return np.clip(t/a,0,1)*np.clip((d-t)/r,0,1)
fm=lambda f:np.sin(2*np.pi*np.cumsum(f)/SR)
def som(k,d,p):
    d=d or .5
    if k=='pa': t=T(.22); return ru(.22,500,5000)*np.exp(-t*26)+.7*np.sin(2*np.pi*95*t)*np.exp(-t*24)
    if k in('queda','sobe'): t=T(d); u=t/d; u=1-u if k=='sobe' else u; return .5*fm(900*np.exp(-u*2.0))*env(len(t),.03,.12)+.5*ru(d,300,3500)*env(len(t),.2,.1)
    if k=='assobio': t=T(d); return fm(1900-1300*(t/d)**1.5)*env(len(t),.02,.04)
    if k=='impacto': t=T(.7); return 1.1*fm(150*np.exp(-t*9)+38)*np.exp(-t*6)+.6*ru(.7,80,2500)*np.exp(-t*20)
    if k=='grave': t=T(d); return (ru(d,28,140)+.3*np.sin(2*np.pi*45*t))*env(len(t),.3,.4)
    if k=='lava': t=T(d); x=ru(d,50,700)*(.6+.4*np.sin(2*np.pi*9*t)); return x*env(len(t),.02,.4)+sum_bolhas(d,90,260,16)
    if k in('agua','jato'): t=T(d); return ru(d,500 if k=='agua' else 250,7000)*(.65+.2*np.sin(2*np.pi*7*t))*env(len(t),.06,.25)*.7+.5*sum_bolhas(d,350,1100,22)
    if k=='bolha': return sum_bolhas(d,300,900,16)
    if k=='pop': t=T(.12); return fm(380+1500*t/.12)*np.exp(-t*30)
    if k=='metal': t=T(.9); return sum(np.sin(2*np.pi*f*t)*np.exp(-t*a) for f,a in((210,7),(523,8),(1187,11),(1733,14),(2610,19)))*.35+ru(.9,100,4000)*np.exp(-t*35)
    if k in('chiado','vapor','sopro','vento'): lo,hi={'chiado':(2500,12000),'vapor':(400,8000),'sopro':(250,2600),'vento':(150,1100)}[k]; t=T(d); return ru(d,lo,hi)*env(len(t),{'sopro':d*.5,'vento':.5}.get(k,.02),d*.5)
    if k in('broca','motor'): t=T(d); f=(62 if k=='broca' else 40+70*np.minimum(1,t/d*1.4)); ph=np.cumsum(np.ones(len(t))*f)/SR; x=filt(2*(ph%1)-1+.7*(2*((ph*1.51)%1)-1),60,1500 if k=='broca' else 700); return (x+(.5*ru(d,900,5000)*(.5+.5*np.sign(np.sin(2*np.pi*23*t))) if k=='broca' else 0))*env(len(t),.12,.3)*.7
    if k=='ding': t=T(1.1); return sum(a*np.sin(2*np.pi*f*p*t)*np.exp(-t*e) for f,a,e in((1046,.7,4),(2093,.35,6),(3140,.15,9)))
    if k=='caixa': return np.concatenate([ru(.05,1500,8000)*.6,som('ding',0,1.5)])+0
    if k=='tique': t=T(.5); return sum(np.where((t>=i*.12),np.sin(2*np.pi*(1200+i*150)*t)*np.exp(-np.maximum(0,t-i*.12)*60),0) for i in range(4))
    if k=='alerta': t=T(.6); return np.sign(np.sin(2*np.pi*(660+220*(np.sin(2*np.pi*5*t)>0))*t))*.35*env(len(t))
    if k=='triste': t=T(.6); return filt(2*((np.cumsum(330-130*(t/.6)+6*np.sin(40*t))/SR)%1)-1,100,1400)*env(len(t),.02,.2)
    if k=='suspense': t=T(d); return sum(np.sin(2*np.pi*f*t+.4*np.sin(2*np.pi*5*t)) for f in(110,130.8,155.6))*.33*env(len(t),.3,.4)*(.6+.4*(t/d))
    raise KeyError(k)
def sum_bolhas(d,a,b,n):
    o=np.zeros(int(d*SR))
    for _ in range(int(n*d)+1):
        m=.09; i=rg.integers(0,max(1,len(o)-int(m*SR))); t=T(m); f=rg.uniform(a,b); x=np.sin(2*np.pi*(f*t+f*3*t*t))*np.exp(-t*35)*.5; o[i:i+len(x)]+=x[:len(o)-i]
    return o
fx=np.zeros(N+SR*3)
for s in ep['sons']:
    if quando(s['em'])>=D: continue
    x=som(s['som'],s['dur'],s['tom']); x=x/max(1e-6,abs(x).max())*s['vol']; i=int(quando(s['em'])*SR); fx[i:i+len(x)]+=x
# trilha: marimba + baixo + percussao leve, 126 bpm, tom menor maroto; muda de energia por batida
mu=np.zeros(N+SR*3); bt=60/126; hz=lambda m:440*2**((m-69)/12)
def nota(i,m,v,k):
    d={'mar':.45,'baixo':.34}[k]; t=T(d); f=hz(m); x=(np.sin(2*np.pi*f*t)*np.exp(-t*9)+.35*np.sin(2*np.pi*f*4*t)*np.exp(-t*24)) if k=='mar' else filt(2*((f*t)%1)-1,40,520)*np.exp(-t*6)*env(len(t),.005,.05); mu[i:i+len(x)]+=x*v
seq={'alegre':[(57,[69,72,76,72]),(57,[69,72,77,76]),(53,[65,69,72,69]),(52,[64,68,71,74])],'suspense':[(50,[62,65,69,68]),(50,[62,65,70,69]),(46,[58,62,65,64]),(45,[57,61,64,67])],'epico':[(50,[62,69,74,77]),(46,[58,65,70,74]),(48,[60,67,72,76]),(45,[57,64,69,73])],'leve':[(48,[72,76,79,76]),(53,[69,72,77,76]),(55,[71,74,79,77]),(48,[72,76,79,84])]}[ep.get('clima','alegre')]; melo=[0,None,2,1,None,3,None,1]
for c in range(int(D/(bt/2))+1):
    t=c*bt/2; i=int(t*SR); comp=(c//8)%4; ba,ac=seq[comp]; n=melo[c%8]
    calmo=any(quando(a)<t<quando(b) for a,b in ep.get('calmo',[['ideia','erupcao']])); forte=any(quando(a)<t<quando(b) for a,b in ep.get('forte',[['erupcao','ciclo']]))
    if calmo:
        if c%4==0: nota(i,45,.5,'baixo')
        continue
    if n is not None: nota(i,ac[n]+(12 if forte and c%16>7 else 0),.34,'mar')
    if c%8 in(0,3,6): nota(i,ba-12,.55,'baixo')
    if c%4==0: k=T(.16); mu[i:i+len(k)]+=.6*fm(120*np.exp(-k*28)+45)*np.exp(-k*20)
    if c%2==1 or forte: k=T(.05); mu[i:i+len(k)]+=.13*ru(.05,5000,14000)*np.exp(-k*90)
    if c%8==4: k=T(.12); mu[i:i+len(k)]+=.26*ru(.12,900,6000)*np.exp(-k*32)
with wave.open(str(B/'audio/voz.wav')) as f: v=np.frombuffer(f.readframes(f.getnframes()),np.int16)/32768
v=np.pad(v,(0,N))[:N]; h=480; e=np.sqrt((np.pad(v,(0,h))[:len(v)//h*h].reshape(-1,h)**2).mean(1)); e=np.convolve(e,np.ones(15)/15,'same'); du=np.interp(np.arange(N),np.arange(len(e))*h,np.clip(e/.06,0,1))
mu=mu[:N]/abs(mu).max(); fx=fx[:N]; out=v*1.0+mu*(.30-.17*du)+fx*(.62-.24*du)
fi=int(.03*SR); out[-fi:]*=np.linspace(1,0,fi)**.5
out=np.tanh(out*1.95)*.84  # ~-14 LUFS
with wave.open(str(B/'audio/mix.wav'),'wb') as f: f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes((out*32767).astype(np.int16).tobytes())
print('mix ok',round(len(out)/SR,2),'rms voz/musica/fx',*(round(float(np.sqrt((x**2).mean())),3) for x in(v,mu*.15,fx*.45)))
