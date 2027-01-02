"""Biblioteca de MOMENTOS dirigidos. Cada momento = camera + acao + efeito + som prontos. O agente escolhe o momento e preenche os espacos."""
import json,re,math; from pathlib import Path; import dramaturgo as D
A=Path(__file__).parent; MED=json.loads((A/'medidas.json').read_text('utf8')); MICRO=['virus','bacteria','globulo_branco','globulo_vermelho','neuronio','glicose']
ORG='cerebro coracao pulmoes estomago figado rins intestino ossos musculos olhos'.split(); EFE='acelera queima congela escurece brilha incha seca'.split(); LIQ=D.LIQ
LUGARES=[l for l in D.LUG]+['subsolo','corte']
class Ep:
    def __init__(s,cast,est):
        s.O=[];s.Q=[];s.K=[];s.T=[];s.S=[];s.TR=[];s.H=[];s.LI=[];s.n=0;s.cast=cast;s.est=est;s.lx={};s.vis=set();s.hp={};s.liq={}
        s.O.append(dict(id='ambiente',tipo='dados',ini=dict(noite=est.get('noite',0),entardecer=0))); s.O.append(dict(id='medidor',tipo='dados',ini=dict(ver=0,metros=0,temp=20)))
        for i,c in cast.items(): s.cria(i,c)
        s.ox=0; s.escuro=False
    def cria(s,i,c):
        t=c['tipo']
        if t=='pessoa':
            hx=lambda k,d: c[k] if re.fullmatch('#[0-9a-fA-F]{6}',str(c.get(k,''))) else d
            op=dict(pele=hx('pele','#c68a5e'),roupa=hx('roupa','#3f7fd6'),detalhe=hx('detalhe','#ffd23f'),cabelo=hx('cabelo','#3a2418'),calca=hx('calca','#2b3550'),sapato='#3a2a2a',oculos=bool(c.get('oculos')),estilo='vo' if c.get('penteado')=='bobes' else 'x',chapeu=c.get('chapeu') if c.get('chapeu') in D.CHAPEUS else '',penteado=c.get('penteado') if c.get('penteado') in D.PENT else 'curto',barba=bool(c.get('barba')),traje=c.get('traje') if c.get('traje') in('terno','jaleco') else '')
            s.O.append(dict(id=i,tipo='pessoa',opc=op,ini=dict(ver=0,pose='parada',cara='neutra',olhar=0,suor=0)))
        else: s.O.append(dict(id=i,tipo=t,altura=1,opc={k:v for k,v in c.items() if k not in('id','tipo','desc')},ini=dict(ver=0)))
    def razao(s,i):
        c=s.cast[i]; t=c['tipo']
        if t=='pessoa': return .5
        if t=='montado':
            p=c['partes']; w=max(q['pos'][0]+q['tam'][0]/2 for q in p)-min(q['pos'][0]-q['tam'][0]/2 for q in p); h=max(q['pos'][1]+q['tam'][1]/2 for q in p)-min(q['pos'][1]-q['tam'][1]/2 for q in p); return max(.15,min(6,w/max(.05,h)))
        m=MED.get(f"{t}:{c.get('especie') or c.get('nome')}"); r=m[0] if isinstance(m,list) else 1.2; return max(r*.9,.75) if t=='bicho' else r
    def a(s,t,al,dur=0,cv='suave',**f): s.Q.append(dict(em=round(t,3),alvo=al,dur=round(dur,3),curva=cv,faz=f))
    def som(s,t,k,v=.5,d=None,tom=1): s.S.append(dict(em=round(max(0,t),3),som=k,vol=v,dur=d,tom=tom))
    def treme(s,t,d,f): s.TR.append(dict(em=round(t,3),dur=d,forca=f))
    def txt(s,t,d,x,**k):
        if s.hp: k['y']=max(18,k.get('y',0))
        s.T.append(dict(em=round(t,3),dur=round(d,2),texto=str(x).upper(),tam=min(170,int(1480/max(7,len(str(x))))),**{'y':11,'cor':'#ffd23f',**k}))
    def hud(s,t,d,tipo,**k): s.H.append(dict(em=round(t,3),dur=round(d,3),tipo=tipo,**k))
    def cam(s,t,pos,olhar,dur=0,cv='sai',der=(0,0,-.22),**k): s.K.append(dict(em=round(t,3),pos=[round(pos[0]+(0 if k.get('segue') else s.ox),2),round(pos[1],2),round(pos[2],2)],olhar=[round(olhar[0]+(0 if k.get('segue') else s.ox),2),round(olhar[1],2),round(olhar[2],2)],dur=dur,curva=cv,deriva=list(der),**k))
    def geral(s,t,dur=0,z=10.2,x=0,y=1.9,**k): s.cam(t,(x+.3,y+.25,z),(x,y-.35,0),dur,**k)
    def perto(s,t,i,dur=0,f=1.0,lado=.5,**k):
        x,y,z,w,h=s.P[i]; pes=s.cast.get(i,{}).get('tipo')=='pessoa'; c=(y+h*.74) if pes else y+h*.55; d=max(2.5,(h*1.55 if pes else max(h*1.75,w*2.55)))*f; s.cam(t,(x+lado,c+.25,z+d),(x,c-d*.10,z),dur,**k)
    def baixo(s,t,i,dur=0,f=1,**k): x,y,z,w,h=s.P[i]; d=max(4.2,h*1.75,w*2.7)*f; s.cam(t,(x-.9,.55,z+d),(x,y+h*.5,z),dur,**k)
    def lugar(s,l,t):
        s.t0=t; s.P={}
        for i in s.vis: s.a(t,i,ver=0)
        s.vis=set()
        if l not in s.lx:
            x=len(s.lx)*300; s.lx[l]=x
            if l in('subsolo','corte'):
                cm={'gelo':[[0,'#eef6fc'],[-.9,'#cfe6f5'],[-7,'#a9cfe8'],[-14,'#86b3d6'],[-26,'#5f8dbb'],[-37,'#3f6697']],'oceano':[[0,'#d9c48a'],[-.9,'#c2a566'],[-7,'#8a7a5a'],[-14,'#5f6670'],[-26,'#474a5c'],[-37,'#33334a']]}.get(s.est.get('solo'),[[0,'#8a5230'],[-.9,'#b8683a'],[-7,'#a0522f'],[-14,'#8b7a72'],[-26,'#6b5f68'],[-37,'#57404a']])
                s.O.append(dict(id='lugar_'+l,tipo='solo',opc=dict(camadas=cm,topo={'gelo':'#f4f9ff','oceano':'#e5cf94'}.get(s.est.get('solo'),'#5fb83a'),neve=bool(s.est.get('solo')),larg=1.5 if l=='corte' else 1.15),ini=dict(x=x,prof=.02,agua=-99)))
                fundo=s.est.get('quintal','campo'); s.O.append(dict(id='fundo_'+l,tipo='quintal' if fundo=='quintal' else 'lugar',opc={} if fundo=='quintal' else dict(tipo=fundo,semchao=True),ini=dict(x=x,y=-.02)))
                if fundo=='quintal': s.O.append(dict(id='casa_'+l,tipo='casa',ini=dict(x=x-1.1,z=-5,luz=0)))
                s.LI.append(dict(x=x,ceu=D.LUG.get(fundo,D.LUG['campo'])[:2],escuro=fundo=='fundo_mar',mar=fundo=='fundo_mar',noite=s.est.get('noite',0)))
            else:
                ca,cb,modo,ex=D.LUG[l]; s.O.append(dict(id='lugar_'+l,tipo='lugar',opc=dict(tipo=l),ini=dict(x=x))); s.LI.append(dict(x=x,ceu=[ca,cb],escuro='estrela' in ex or l in('corpo','cerebro','fundo_mar'),estrelas='estrela' in ex,mar=l=='fundo_mar',noite=0 if modo=='dentro' else s.est.get('noite',0)))
        s.ox=s.lx[l]; s.l=l
        if l in s.liq: s.a(t,s.liq[l],0,nivel=0)
        s.a(t,'ambiente',noite=s.est.get('noite',0),entardecer=0); s.a(t,'medidor',ver=0)
    def poe(s,i,x=0,y=0,z=0,larg=2.6,alt=2.6,vira=0,t=None,ver=1,pose=None,cara=None,**k):
        r=s.razao(i); h=min(alt,larg/max(.05,r)); w=h*r; t=s.t0 if t is None else t; c=s.cast[i]; s.P[i]=[x,y,z,w,h]; s.vis.add(i); b=dict(x=s.ox+x,y=y,z=z,rz=0,rx=0,treme=0,gelo=0,brilho=0,ex=1,ey=1,ver=ver,esc=h/2.15 if c['tipo']=='pessoa' else h)
        if c['tipo']=='pessoa': b.update(ry=.42*vira,olhar=.5*vira,suor=0,derrete=0,fala=0,olhary=0); s.a(t,i,pose=pose or 'cintura',cara=cara or 'neutra')
        elif c['tipo']=='bicho': b.update(ry=-.42 if vira>=0 else 3.1416+.42,anda=0,boca=0)
        else:
            b.update(ry=0 if c['tipo']!='pronto' else -.35)
            if c['tipo']=='astro': b.update(fogo=0)
        b.update(k); s.a(t,i,**b); return h
    def par(s,A,B,x=1.12,alt=2.6):
        # dois lutadores equilibrados: o mais alto passa no maximo 30% do mais baixo
        ra,rb=s.razao(A),s.razao(B); ha,hb=min(alt,2.75/ra),min(alt,2.75/rb); m=min(ha,hb)*1.3; s.poe(A,-x,z=.1,larg=2.75,alt=min(ha,m),vira=1); s.poe(B,x,z=-.1,larg=2.75,alt=min(hb,m),vira=-1)
    def pose(s,t,i,p,c): s.cast[i]['tipo']=='pessoa' and s.a(t,i,pose=p,cara=c)
    def reage(s,t,i,k='susto'):
        if s.cast[i]['tipo']=='pessoa': s.pose(t,i,*{'susto':('panico','susto'),'medo':('panico','medo'),'festa':('festa','alegre'),'triste':('parada','triste'),'orgulho':('cintura','orgulho'),'trama':('cintura','malandra'),'aponta':('apontar','malandra')}[k]); k in('medo','susto') and s.a(t,i,.3,suor=1)
        elif s.cast[i]['tipo']=='bicho': s.a(t,i,boca=1 if k in('susto','medo','festa','trama','aponta') else 0); k in('medo','susto') and s.a(t,i,treme=.6)
    def fx(s,t,k,d,x,y,z=.3,e=1,**m):
        B=dict(po=dict(cor=['#d8cbb5','#b9a98f'],n=34,vida=.65,vel=3.8,g=4,esp=1.6,tam=[.09,.24],cresce=.7),estrela=dict(cor=['#ffd23f','#fff','#ff8a20'],n=30,vida=.45,vel=7.5,g=3,esp=2,tam=[.06,.16],brilha=.8),fogo=dict(cor=['#ffb02e','#ff6a1f','#ffe27a'],n=100,vida=.65,vel=3.4,g=-3,esp=.45,tam=[.1,.27],brilha=1.1,cresce=.6,tinta=.012),fumaca=dict(cor=['#fff','#e6ecf1'],n=80,vida=1.1,vel=4.5,g=-1,esp=.45,tam=[.16,.38],cresce=1.2,tinta=.025),boom=dict(cor=['#ffb02e','#ff6a1f','#fff0b0'],n=70,vida=.7,vel=8.5,g=2,esp=2.4,tam=[.16,.44],brilha=1,cresce=.9),caco=dict(cor=['#6b5d60','#8f8288'],n=44,vida=1.1,vel=8.5,g=10,esp=2.2,tam=[.06,.2],forma='pedra'),agua=dict(cor=['#4cc4ff','#8fe0ff'],n=120,vida=.9,vel=7,g=12,esp=.55,tam=[.05,.14]),faisca=dict(cor=['#ffd23f','#fff3b0'],n=80,vida=.5,vel=7.5,g=9,esp=1.6,tam=[.03,.08],brilha=1.2,tinta=0),confete=dict(cor=['#ff5d73','#ffd23f','#5b8def','#6dd16a'],n=90,vida=1.6,vel=9,g=6,esp=.9,tam=[.05,.1],forma='pedra',tinta=.008),pedra=dict(cor=['#8f8288','#b8a48c'],n=70,vida=1.1,vel=1,g=9,esp=.4,dir=[0,-1,0],tam=[.06,.2],forma='pedra'),terra=dict(cor=['#8a5230','#b8683a'],n=50,vida=.8,vel=5.5,esp=1,dir=[.4,1,0],tam=[.05,.14],forma='pedra'),gelo=dict(cor=['#dff6ff','#9fe4ff'],n=60,vida=.9,vel=4,g=5,esp=1.6,tam=[.05,.15],forma='pedra',brilha=.15))[k]
        B={**B,**m}; B['tam']=[round(v*e,3) for v in B['tam']]; B['vel']=B['vel']*(.5+.5*e); s.n+=1; i=f'e{s.n}'; s.O.append(dict(id=i,tipo='emissor',opc=B,ini=dict(x=s.ox+x,y=y,z=z,ver=0,fluxo=0))); s.a(t,i,ver=1,fluxo=1); s.a(t+d,i,fluxo=0); s.a(t+d+B['vida']+.05,i,ver=0); return i
    def bate(s,t,x,y=.1,f=.2,e=1): s.som(t,'impacto',.85); s.treme(t,.4,f); s.fx(t,'po',.12,x,max(.1,y),e=e)
    def tomba(s,t,i,d):
        # bicho tomba de lado (patas para a camera); pessoa e objeto tombam no eixo z
        h=s.P[i][4]; s.a(t,i,d,'quica' if d else 'suave',**(dict(rx=-1.35,y=h*.3) if s.cast[i]['tipo']=='bicho' else dict(rz=-1.5,y=.4)))
    def copia(s,i,n):
        r=[]
        for k in range(n): j=f'{i}_c{k}_{s.n}'; s.n+=1; s.cast[j]=s.cast[i]; s.cria(j,s.cast[i]); r.append(j)
        return r
    def peca(s,i,tipo,opc=None,altura=None,**ini):
        if not any(o['id']==i for o in s.O): s.O.append(dict(id=i,tipo=tipo,opc=opc or {},**({'altura':altura} if altura else {}),ini=dict(ver=0,**ini)))
        s.a(s.t0,i,ver=1,x=s.ox+ini.get('x',0),**{k:v for k,v in ini.items() if k!='x'}); s.vis.add(i)
MOM={}
def m(nome,slots,mostra,ex,lug=None):
    def d(f): MOM[nome]=dict(f=f,slots=slots.split(),mostra=mostra,ex=ex,lug=lug); return f
    return d
# ---- CONFRONTO ----
@m('choque','A B','A e B correm um contra o outro e batem de frente','Um urso polar acaba de bater de frente com um gorila.')
def _(E,t,d,k,A,B,**o):
    E.par(A,B); T=max(.45,min(k-t,d*.55)); z=t==0
    for i,l in((A,-1),(B,1)): E.a(t,i,x=E.ox+l*(2.0 if z else 2.7),anda=1,boca=1); E.pose(t,i,'voar','esforco'); E.a(t,i,T,'entra',x=E.ox+l*.78); E.a(t+T,i,.14,'sai',x=E.ox+l*1.45,rz=-l*.25); E.a(t+T+.14,i,.4,'mola',x=E.ox+l*1.05,rz=0,anda=0); E.pose(t+T,i,'panico','esforco')
    E.bate(t+T,0,1.1,.28); E.fx(t+T,'estrela',.1,0,1.5,.9,1.4); E.som(t,'sopro',.5,T); E.geral(t,z=9.4); E.geral(t+T,.1,z=7.8); E.geral(t+T+.3,.5,z=8.8)
@m('ficha','A numero rotulo','A sozinho, imponente, com um numero gigante na tela (peso, velocidade, temperatura, forca...)','O urso polar pesa mais de quinhentos quilos.')
def _(E,t,d,k,A,numero='',rotulo='',**o):
    h=E.poe(A,0,larg=3.1,alt=3.0,vira=1); E.a(t,A,boca=1); E.reage(t,A,'orgulho'); E.baixo(t,A,f=1.1); E.cam(t+d*.5,(1.3,h*.55+.2,max(4.3,h*1.7,E.P[A][3]*2.5)),(0,h*.5-.2,0),.35); E.a(t,A,.25,'mola',ey=1.08); E.a(t+.25,A,.3,ey=1); E.som(t,'impacto',.5); E.fx(t,'po',.1,0,.1)
    numero and E.txt(max(t,k-.1),d-(k-t),numero,sub=str(rotulo).upper() or None); E.som(k,'ding',.5)
@m('golpe','A B','A avanca e acerta B com forca; B e jogado para tras','O gorila acerta um soco que joga o urso longe.')
def _(E,t,d,k,A,B,dano=25,**o):
    E.par(A,B); T=max(t+.3,k); E.a(t,A,anda=1,boca=1); E.pose(t,A,'apontar','esforco'); E.a(t,A,max(.1,T-t-.22),x=E.ox-1.5); E.a(T-.2,A,.2,'entra',x=E.ox+.15,z=.4); E.a(T,B,.2,'sai',x=E.ox+1.75,rz=-.55,y=.5); E.a(T+.2,B,.35,'quica',y=0,rz=0,x=E.ox+1.3); E.reage(T,B); E.a(T+.3,A,.4,x=E.ox-1.05,z=0,anda=0); E.bate(T,1,1,.3); E.fx(T,'estrela',.1,1,1.4,1,1.5); E.hud(T,.12,'flash'); E.geral(t,z=9.2); E.perto(T+.05,B,.12,1.15); E.geral(T+.75,.35,z=8.8); E.hp_dano(T,B,dano)
@m('esquiva','A B','A ataca, mas B pula por cima e A passa direto e se da mal','O urso avanca, mas o gorila pula por cima dele.')
def _(E,t,d,k,A,B,**o):
    E.par(A,B,1.15,2.3); T=max(t+.25,k-.1); E.a(t,A,anda=1,boca=1); E.pose(t,A,'voar','esforco'); E.a(T,A,.6,'entra',x=E.ox+2.2); E.a(T,B,.34,'sai',y=2.7,x=E.ox-.1); E.a(T+.34,B,.34,'entra',y=0,x=E.ox-1.3); E.a(T,B,.68,'linear',rz=6.28); E.a(T+.69,B,rz=0); E.pose(T,B,'voar','alegre'); E.pose(T+.7,B,'festa','alegre'); E.a(T+.6,A,.3,rz=-.9); E.reage(T+.6,A,'triste'); E.som(T,'sobe',.5,.4); E.bate(T+.6,1.9); E.geral(t,z=9.6,y=2.2); E.geral(T+.65,.25,z=8.4,x=.2); E.hp_dano(T+.6,A,12)
@m('arremesso','A O B','A joga o objeto O, que voa e acerta B na cabeca','Entao ele arranca uma pedra enorme e joga na cabeca do urso.')
def _(E,t,d,k,A,O,B,**o):
    E.par(A,B,1.2,2.2); h=E.poe(O,-1.0,y=2.35,z=.3,larg=1.2,alt=1.1); T=max(t+.35,k-.25); E.reage(t,A,'festa'); E.a(T,O,.5,'linear',x=E.ox+1.2,rz=-7); E.a(T,O,.22,'sai',y=3.4); E.a(T+.22,O,.28,'entra',y=1.9); E.a(T+.5,O,.4,'quica',y=0,x=E.ox+2.1); E.reage(t,B,'medo'); E.a(T+.5,B,.15,'sai',rz=-.45); E.a(T+.65,B,.4,'mola',rz=0); E.som(T,'assobio',.45,.5); E.bate(T+.5,1.2,1.8,.28); E.fx(T+.5,'estrela',.1,1.25,2.2,.8,1.4); E.geral(t,z=9.4,y=2.1); E.perto(T+.45,B,.18,1.3); E.hp_dano(T+.5,B,20)
@m('derrubado','A B','B desaba no chao derrotado e A fica de pe por cima','O urso despenca no chao e nao levanta mais.')
def _(E,t,d,k,A,B,**o):
    E.poe(B,.5,larg=2.4,alt=2.2,vira=-1); E.poe(A,-1.35,z=-.5,larg=1.8,alt=2.4,vira=1); T=max(t+.2,k-.2); E.reage(t,B); E.tomba(T,B,.5); E.bate(T+.22,.6,.1,.26,1.3); E.reage(T+.5,A,'festa'); E.baixo(t,B); E.geral(T+.4,.35,z=8.8); E.hp_dano(T,B,30)
@m('furia','A','A treme, pega fogo de raiva e cresce','So que isso deixa o gorila furioso de verdade.')
def _(E,t,d,k,A,**o):
    h=E.poe(A,0,larg=2.3,alt=2.2,vira=1); E.a(t,A,treme=1.3,boca=1); E.reage(t,A,'trama'); E.pose(t,A,'panico','esforco'); E.a(k,A,.6,'mola',ex=1.35,ey=1.35); E.a(k,A,.3,brilho=1,corBrilho='#ff4a1a'); E.fx(k-.1,'fogo',max(.8,d*.6),0,h*.4,-.3,1.2,area=[1.8,1,.3]); E.som(t,'grave',.6,d); E.som(k,'chiado',.6,1); E.treme(k,.9,.12); E.perto(t,A,0,1.15); E.baixo(k,A,.35,1.25)
@m('vence','A B','A comemora em cima de B caido, com confete','E quem vence e o urso polar.')
def _(E,t,d,k,A,B,texto='VENCEU!',**o):
    E.poe(B,.45,z=.5,larg=2.3,alt=1.6,vira=-1); E.tomba(t,B,0); E.reage(t,B,'triste'); h=E.poe(A,-.15,y=.05,z=-.9,larg=2.7,alt=3.0,vira=1); E.reage(t,A,'festa'); E.a(t,A,boca=1); [E.fx(t+.1+j*.5,'confete',.25,x,.2,-.5) for j,x in enumerate((-1.6,1.6))]; E.som(t,'impacto',.6); E.som(k,'ding',.6,None,1.5); E.txt(k-.05,d-(k-t),texto or 'VENCEU!',cor='#6dff7a'); E.baixo(t,A,f=1.2); E.geral(t+d*.5,.4,z=8.6)
# ---- PERIGO ----
@m('cai_do_ceu','O P','O despenca do ceu e quase esmaga P, que pula de susto','Uma geladeira cai do ceu bem na sua frente.')
def _(E,t,d,k,O,P,**o):
    E.poe(P,-1.1,larg=1.5,alt=2.0,vira=1); h=E.poe(O,.75,larg=2.5,alt=2.9); T=max(t+.35,k) if t else .5; E.a(t,O,y=7.5 if t else 4.2); E.a(T-.38,O,.38,'entra',y=0); E.reage(t,P,'susto'); E.a(T,P,.2,'sai',y=.8,x=E.ox-1.45); E.a(T+.2,P,.25,'entra',y=0); E.som(T-.45,'assobio',.5,.45); E.bate(T,.75,.1,.36,1.6); E.fx(T,'caco',.1,.75,.2,.5); E.geral(t,z=9.8,y=2.3); E.geral(T,.1,z=8.2); E.perto(T+.7,P,.3,1.2)
@m('chuva','O P','dezenas de O chovem do ceu sobre P','Comeca a chover diamante do tamanho de uma bola.')
def _(E,t,d,k,O,P,**o):
    E.poe(P,0,z=-.2,larg=1.6,alt=2.1); E.reage(t,P,'festa' if o.get('bom') else 'medo')
    for j,c in enumerate(E.copia(O,11)):
        x=-1.9+((j*1.37)%3.8); tt=(t if t else -.45)+j*max(.12,(d-.9)/12); z=-.9 if abs(x)<.7 else .2+(j%3)*.3; E.poe(c,x,y=7,z=z,larg=.95,alt=.85,t=tt,ver=1); E.a(tt,c,.55,'entra',y=0); E.a(tt,c,.55,'linear',rz=(j%5-2)*.5); j%2==0 and (E.som(tt+.5,'pop',.4,None,.8+j*.06),E.fx(tt+.55,'po',.08,x,.1,z,.6))
    E.geral(t,z=10,y=2.4); E.perto(t+d*.5,P,.3,1.55)
@m('multiplica','O','O vira 2, depois muitos, ate lotar a tela','So que cada uma se divide em duas, e em quatro.')
def _(E,t,d,k,O,**o):
    E.poe(O,0,larg=1.3,alt=1.3); cs=E.copia(O,14); g=[(-1.3,0),(1.3,0),(-.65,1.3),(.65,1.3),(0,2.6),(-1.5,2.4),(1.5,2.4),(-.7,3.6),(.8,3.7),(-1.7,1.2),(1.7,1.2),(-1.6,3.5),(1.7,3.5),(0,4.4)]
    for j,(c,p) in enumerate(zip(cs,g)): tt=k-.2+(0 if j<2 else .45+.07*j)*min(1.3,d/3); E.poe(c,p[0],p[1],-.1*(j%3),larg=1.15,alt=1.15,t=tt); h=E.P[c][4]; E.a(tt,c,esc=.05); E.a(tt,c,.22,'mola',esc=h); E.som(tt,'pop',.45,None,.8+j*.07)
    E.perto(t,O,0,1.5); E.geral(k,.5,z=10,y=2.4)
@m('enche','P liquido','o lugar enche de LIQUIDO ate o pescoco de P, que entra em panico','A areia sobe ate o seu pescoco em segundos.')
def _(E,t,d,k,P,liquido='agua',**o):
    E.poe(P,0,z=-.4,larg=1.7,alt=2.3); E.liquido(liquido); q=E.liq[E.l]; E.a(t,q,nivel=.25); E.a(t,q,d*.85,nivel=1.45); E.reage(t,P,'susto'); E.reage(k,P,'medo'); co={'agua':['#4cc4ff','#8fe0ff'],'lava':['#ff6a1f','#ffb02e'],'areia':['#e5bd6e','#d0a452'],'lama':['#7a5230','#8f6540'],'sangue':['#c81e2e','#e0344a'],'gosma':['#6fe04a','#8cf06a']}[liquido]
    for x in(-1.5,1.5): E.fx(t,'pedra',d*.8,x,4.9,-.9,1,cor=co,n=150,vida=.95,g=8,esp=.1,area=[.5,.3,.5],tam=[.06,.17],forma='esf',tinta=.01,vel=3)
    E.som(t,'lava' if liquido=='lava' else 'agua',.6,d*.9); E.treme(t,d*.8,.03); E.geral(t,z=8.2); E.perto(t+d*.5,P,.45,1.25)
@m('paredes','P','duas paredes de pedra se fecham para esmagar P','De repente as paredes comecam a se fechar.')
def _(E,t,d,k,P,**o):
    E.poe(P,0,larg=1.5,alt=2.2); E.reage(t,P,'medo')
    for n,l in(('par_e',-1),('par_d',1)):
        E.peca(n,'montado',dict(partes=[dict(forma='caixa',tam=[1.6,1,1.8],pos=[0,.5+j,0],cor=['#8a8290','#77707e'][j%2]) for j in range(5)]),x=l*2.9,y=0,z=-.1); E.a(t,n,d*.9,'suave',x=E.ox+l*1.42)
    E.som(t,'grave',.75,d); E.treme(t,d,.06); E.fx(t,'pedra',d*.8,0,4.6,-.4,area=[3.5,.3,1]); E.geral(t,z=8.6); E.perto(t+d*.5,P,.4,1.3)
@m('teto','P','um teto de espinhos desce em cima de P','E o teto cheio de espinhos comeca a descer.')
def _(E,t,d,k,P,**o):
    E.poe(P,0,larg=1.5,alt=2.0); E.reage(t,P,'medo'); E.peca('teto','espinhos',x=0,y=5.2,z=-.1); E.a(t,'teto',y=5.0); E.a(t,'teto',d*.9,y=2.5); E.a(k,P,.5,ey=.8); E.som(t,'grave',.7,d); E.som(k,'metal',.5); E.treme(t,d,.05); E.fx(t,'pedra',d*.8,0,4.6,-.6,area=[3.5,.3,1]); E.geral(t,z=9,y=2.2); E.cam(t+d*.5,(.8,.7,5.2),(0,2.1,0),.4)
@m('foge','P A','P corre desesperado com A logo atras','Voce corre, mas o urso e mais rapido.')
def _(E,t,d,k,P,A,**o):
    E.poe(P,-5,larg=1.5,alt=1.9,vira=1); E.poe(A,-7.4,z=-.3,larg=2.6,alt=2.7,vira=1); E.pose(t,P,'voar','medo'); E.a(t,P,suor=1); E.a(t,A,anda=1,boca=1); E.pose(t,A,'voar','esforco'); E.a(t,P,d,'linear',x=E.ox+6); E.a(t,A,d,'linear',x=E.ox+4.1)
    for j in range(int(d/.22)): E.som(t+j*.22,'pa',.22); E.a(t+j*.22,P,.11,'sai',y=.25); E.a(t+j*.22+.11,P,.1,'entra',y=0)
    E.cam(t,(-.7,2.2,8.6),(-.9,1.5,0),segue=P,der=(0,0,-.35)); E.cam(t+d*.5,(1.4,1.5,5.2),(-.5,1.3,0),.35,segue=P)
@m('emboscada','P A','no escuro, P olha em volta e A surge de repente atras dele','So que tem alguma coisa respirando atras de voce.')
def _(E,t,d,k,P,A,**o):
    E.a(t,'ambiente',noite=1); E.poe(P,.55,z=.5,larg=1.3,alt=1.8,cara='medo'); E.a(t,P,olhar=-.9); E.poe(A,-.75,z=-1.4,larg=4.4,alt=3.5,vira=1,ver=0); T=max(t+.5,k); E.a(T,A,ver=1,esc=E.P[A][4]*.5); E.a(T,A,.2,'mola',esc=E.P[A][4]); E.a(T,A,boca=1); E.reage(T+.1,P,'susto'); E.som(t,'suspense',.55,max(.5,T-t)); E.som(T,'impacto',1); E.som(T,'alerta',.35); E.treme(T,.5,.25); E.hud(T,.1,'flash'); E.perto(t,P,0,1.2,lado=-.4); E.geral(T,.12,z=7.8,y=2)
@m('queima','A','A pega fogo','E o carro inteiro pega fogo.')
def _(E,t,d,k,A,**o):
    h=E.poe(A,0,larg=2.9,alt=2.6); E.fx(k-.25,'fogo',t+d-k+.2,0,h*.35,.35,1.25,area=[E.P[A][3]*.75,h*.4,.3]); E.reage(k-.2,A,'medo'); E.a(k,A,.3,brilho=.8,corBrilho='#ff6a1f'); E.som(k-.25,'chiado',.6,d*.7); E.treme(k-.2,.5,.1); E.perto(t,A,0,1.1); E.perto(t+d*.55,A,.35,1.45,lado=-.7)
@m('congela','A','A congela dentro de um bloco de gelo','Em segundos voce vira um bloco de gelo.')
def _(E,t,d,k,A,**o):
    h=E.poe(A,0,larg=2.5,alt=2.5); E.reage(t,A,'medo'); E.a(t,A,treme=.8); E.a(k,A,.4,'sai',gelo=1); E.a(k+.3,A,treme=0); E.fx(k,'gelo',.4,0,h*.5,.6,1.2); E.som(k,'chiado',.5,.5); E.som(k+.3,'ding',.6,None,1.6); E.perto(t,A,0,1.0); E.perto(k+.2,A,.35,1.4)
@m('explode','O','O explode em pedacos','E tudo explode de uma vez.')
def _(E,t,d,k,O,**o):
    h=E.poe(O,0,larg=2.7,alt=2.6); E.a(t,O,treme=1); E.a(k-.15,O,.15,'entra',ex=1.25,ey=1.25); E.a(k,O,ver=0); [E.fx(k,f,.13,0,h*.5,.5,1.5) for f in('boom','caco')]; E.fx(k+.15,'fumaca',.35,0,h*.2,-.8,.8); E.som(t,'tique',.5); E.som(k,'impacto',1); E.som(k,'vapor',.7,1.2); E.treme(k,.8,.4); E.hud(k,.16,'flash',cor='#fff1c0'); E.perto(t,O,0,1.05); E.geral(k,.12,z=8.6)
# ---- ESCALA E MUDANCA ----
@m('cresce','A P','A cresce sem parar ate ficar gigante ao lado de P','Ele cresce, cresce, e passa da altura de uma casa.')
def _(E,t,d,k,A,P,**o):
    E.poe(P,1.35,z=.5,larg=1.0,alt=1.35,vira=-1); h=E.poe(A,-.45,z=-.4,larg=3.5,alt=4.3,vira=1); E.a(t,A,esc=h*.28 if E.cast[A]['tipo']!='pessoa' else h/2.15*.28)
    for j in range(3): tt=t+.1+j*(d-.5)/3; f=[.5,.74,1][j]; E.a(tt,A,.35,'mola',esc=(h if E.cast[A]['tipo']!='pessoa' else h/2.15)*f); E.som(tt,'sobe',.5,.4,); E.treme(tt+.1,.3,.1+.07*j)
    E.reage(t+d*.35,P,'susto'); E.a(t+d*.5,P,olhary=1); E.cam(t,(.4,1.5,6.4),(0,1.15,0)); E.cam(t+d*.3,(.4,1.6,11.2),(0,2.0,0),d*.45,'suave')
@m('encolhe','A P','A encolhe ate ficar minusculo perto de P','E voce encolhe ate o tamanho de uma formiga.')
def _(E,t,d,k,A,P,**o):
    E.poe(P,-.9,z=-.6,larg=2.6,alt=3.2,vira=1); h=E.poe(A,1.0,z=.6,larg=1.8,alt=2.4,vira=-1); e=h/2.15 if E.cast[A]['tipo']=='pessoa' else h; E.a(k-.2,A,.6,'mola',esc=e*.22); E.reage(k,A,'medo'); E.som(k-.2,'queda',.6,.7); E.geral(t,z=8.6); P0=E.P[A]; E.P[A]=[1,0,.6,.35,.55]; E.perto(k+.45,A,.35,1.2); E.P[A]=P0
@m('compara','A B','a camera sobe de A, pequeno, ate o topo de B, gigantesco','Um humano perto dele fica deste tamanho.')
def _(E,t,d,k,A,B,**o):
    E.poe(A,1.2,z=.8,larg=.8,alt=.95,vira=-1); h=E.poe(B,-.3,z=-2.8,larg=4.6,alt=6.5,vira=1); E.reage(t,A,'susto'); E.cam(t,(1.3,.8,3.6),(1.15,.55,.8)); E.cam(t+d*.28,(.5,2.0,14.5),(0,max(1.8,h*.42),0),d*.45,'suave'); E.som(t+d*.28,'sobe',.5,d*.4); E.som(t+d*.7,'grave',.6,.8)
@m('transforma','A B','fumaca: A some e no lugar aparece B','E o lagarto vira um monstro.')
def _(E,t,d,k,A,B,**o):
    E.poe(A,0,larg=2.4,alt=2.4); E.a(t,A,treme=.7); h=E.poe(B,0,larg=2.9,alt=2.9,ver=0); E.fx(k-.2,'fumaca',.4,0,.6,.5,1.6,esp=1.3); E.a(k,A,ver=0); e=h/2.15 if E.cast[B]['tipo']=='pessoa' else h; E.a(k,B,ver=1,esc=e*.5); E.a(k,B,.3,'mola',esc=e); E.reage(k,B,'festa'); E.som(k-.2,'vapor',.5,.7); E.som(k,'pop',.7); E.perto(t,A); E.perto(k,B,.3,1.2)
@m('conta','P de ate prefixo sufixo','um contador dispara na tela (dinheiro, graus, dias, km) enquanto P reage','Em uma hora voce ja tem um milhao de reais.')
def _(E,t,d,k,P,de=0,ate=100,prefixo='',sufixo='',O=None,**o):
    bom='R$' in str(prefixo); E.poe(P,0,larg=2.0,alt=2.5); E.reage(t,P,'festa' if bom else 'medo'); E.hud(t,d+.02,'contador',de=float(de),ate=float(ate),pre=str(prefixo)+(' ' if prefixo else ''),pos=(' ' if sufixo and str(sufixo)[0].isalpha() else '')+str(sufixo))
    bom and E.fx(t,'pedra',d*.85,0,5,-.4,1.3,cor=['#3ccf5a','#5be37d','#ffd23f'],n=90,vida=1.3,g=5,area=[4,.3,1.4],tam=[.08,.16]); [E.som(t+j*.13,'tique' if j%6==0 else 'pop',.16,None,.8+j*.03) for j in range(int(d*.75/.13))]; E.som(t+d*.76,'caixa' if bom else 'alerta',.5); E.geral(t,z=7.8); E.perto(t+d*.55,P,.35,1.35)
@m('tempo','P texto','dia e noite passam voando; um aviso mostra quanto tempo passou','Trinta dias depois, ja e outra pessoa.')
def _(E,t,d,k,P,texto='DIAS DEPOIS',**o):
    E.poe(P,0,larg=1.9,alt=2.4); [(E.a(t+j*.42,'ambiente',.2,noite=(j+1)%2),E.som(t+j*.42,'sopro',.35,.3)) for j in range(6) if j*.42<d-.3]; E.txt(t+.05,d-.1,texto); E.reage(t,P,'orgulho'); E.geral(t,z=8,der=(0,0,-.5))
@m('orbita','A B','no espaco, B vem crescendo em direcao a A ate bater','A Lua comeca a cair direto na Terra.','espaco')
def _(E,t,d,k,A,B,bate=True,**o):
    E.poe(A,-.35,y=.3,z=-1,larg=3.4,alt=3.1); E.poe(B,1.9,y=3.4,z=.4,larg=1.5,alt=1.3); T=max(t+.5,k if k>t+d*.3 else t+d*.6); E.a(t,B,max(.3,T-t),'entra',x=E.ox+.75,y=2.1); E.som(t,'queda',.5,T-t)
    if bate: [E.fx(T,f,.15,.75,2.2,.9,1.5) for f in('boom','caco')]; E.fx(T,'fogo',d*.4,.6,1.9,.9,1.2); E.a(T,B,.3,ey=.5,ex=.8); E.a(T,A,.6,fogo=1); E.som(T,'impacto',1); E.treme(T,.9,.3); E.hud(T,.16,'flash',cor='#fff1c0')
    E.cam(t,(.5,2.2,10.4),(0,1.75,0),der=(-.15,.05,-.5)); E.cam(T-.15,(.9,2.5,7.6),(.2,1.8,0),.25)
@m('planeta','A texto','close cinematografico de um planeta ou astro girando no espaco','Netuno fica a quatro bilhoes de quilometros daqui.','espaco')
def _(E,t,d,k,A,texto='',**o):
    E.poe(A,0,y=.1,larg=4.6,alt=3.9); E.cam(t,(1.7,2.6,4.7),(.5,2.3,0),der=(-.25,-.05,.5)); E.cam(t+d*.45,(.2,2.2,10.4),(0,1.75,0),d*.35,'suave'); E.som(t,'grave',.5,d*.8); texto and E.txt(k,t+d-k,texto,cor='#b9a0ff')
# ---- CONSTRUCAO E CORTE ----
@m('cava','P','P cava um buraco no quintal, visto em corte com a terra aparecendo','Voce cava um buraco de tres metros no quintal.','corte')
def _(E,t,d,k,P,**o):
    E.poe(P,0,y=-.4,z=-.75,larg=1.5,alt=2.1,pose='cavar',cara='esforco'); E.solo(t,.5); E.a(t,'lugar_corte',d*.9,'linear',prof=2.9); E.a(t,P,d*.9,'linear',y=-2.75); E.fx(t,'terra',d*.85,.55,.2,-.9,1); [E.som(t+.15+j*.48,'pa',.5) for j in range(int(d/.48))]; E.cam(t,(.3,1.5,9.0),(0,.2,0),der=(0,-.35,-.25)); E.cam(t+d*.55,(-.4,.1,6.6),(0,-1.1,0),.4)
@m('desce','P de ate unidade calor','P despenca por um poco sem fim, com a profundidade subindo na tela','Com mil metros, a pedra ja queima a mao.','subsolo')
def _(E,t,d,k,P,de=0,ate=1000,unidade='m',calor=30,**o):
    E.a(t,'lugar_subsolo',prof=60); y0,y1=-9,-38; E.est.get('solo')=='oceano' and E.a(t,'lugar_subsolo',agua=0); E.poe(P,0,y=y0,z=.45 if E.est.get('solo')=='oceano' else -.75,larg=1.9,alt=2.0); E.pose(t,P,'voar','medo'); E.a(t,P,d,'linear',y=y1); E.a(t,P,d,'linear',rz=.5); E.a(t,'medidor',ver=1 if abs(float(ate or 0))>100 else 0,metros=-abs(float(de or 0)),temp=20); E.a(t,'medidor',d*.9,metros=-abs(float(ate or 1000)),temp=float(calor or 30)); E.som(t,'queda',.5,d*.9); E.som(t,'vento',.5,d); E.cam(t,(.4,1.5,8.4),(0,.6,0),segue=P,sx=1,der=(0,0,-.4)); E.cam(t+d*.5,(-.5,.6,5.8),(0,.9,0),.3,segue=P)
@m('enterra','O P','O desce e encaixa dentro do buraco no quintal, visto em corte','Voce desce uma caixa d agua inteira la dentro.','corte')
def _(E,t,d,k,O,P,liquido=None,**o):
    E.solo(t,3.1); E.poe(P,-1.5 if d else 0,y=0,z=-.9,larg=.95,alt=1.75,vira=1); E.a(t,P,x=E.ox-1.75); h=E.poe(O,0,y=-2.95,z=-.7,larg=2.35,alt=2.3); T=max(t+.35,k); E.a(t,O,y=3.6); E.a(T-.45,O,.45,'entra',y=-2.95); E.som(T-.45,'assobio',.4,.4); E.som(T,'metal',.7); E.bate(T,0,-2.7,.2); E.reage(t,P,'aponta'); E.reage(T+.2,P,'festa'); E.cam(t,(.4,1.6,10),(0,.1,0)); E.cam(T+.15,(-.4,-.6,6.8),(0,-1.5,0),.4)
@m('alaga_buraco','O P','o buraco em corte enche de agua com O dentro','Ai vem a chuva e o buraco inteiro alaga.','corte')
def _(E,t,d,k,O,P,**o):
    E.solo(t,3.1); E.poe(O,0,y=-2.95,z=-.9,larg=2.2,alt=2.0); E.poe(P,-1.75,z=-.9,larg=.95,alt=1.75,vira=1); E.reage(t,P,'medo'); E.a(t,'lugar_corte',agua=-3); E.a(t,'lugar_corte',d*.85,agua=-.3); E.a(t+d*.3,O,d*.6,y=-1.4,rz=.2); E.fx(t,'agua',d*.9,0,6,.2,1,dir=[0,-1,0],vel=9,g=6,n=200,vida=.9,esp=.05,area=[6,.5,2],tam=[.02,.05],tinta=0); E.som(t,'agua',.6,d*.9); E.a(t,'ambiente',.3,noite=.55); E.cam(t,(.3,.9,9.2),(0,-.4,0)); E.cam(t+d*.5,(-.3,-.5,6.8),(0,-1.4,0),.4)
@m('monta','O1 O2 O3 P','tres pecas caem e se encaixam uma em cima da outra','Voce empilha pedra, areia e carvao.')
def _(E,t,d,k,O1,O2,O3,P,**o):
    E.poe(P,-1.35,z=.1,larg=1.2,alt=1.9,vira=1); E.reage(t,P,'aponta'); y=0
    for j,i in enumerate((O1,O2,O3)): h=E.poe(i,.7,y=y,z=-.1,larg=2.1,alt=1.25); T=t+.35+j*(d-.8)/3; E.a(t,i,ver=0); E.a(T-.3,i,ver=1,y=6.5); E.a(T-.3,i,.3,'entra',y=y); E.som(T,'metal' if j%2 else 'impacto',.55); E.treme(T,.2,.09); E.fx(T,'po',.08,.7,y+.1,.5,.8); y+=h*.98
    E.reage(t+d-.5,P,'festa'); E.geral(t,z=9.2,y=2.1); E.cam(t+d*.5,(1.3,2.1,7.9),(-.05,1.5,0),.4)
@m('funciona','O P','O funciona: brilha, solta vapor e P comemora','E ele gela a casa inteira sem gastar nada.')
def _(E,t,d,k,O,P,fx='faisca',**o):
    h=E.poe(O,.65,larg=2.4,alt=2.6); E.poe(P,-1.25,z=.3,larg=1.3,alt=2.0,vira=1); E.a(k-.1,O,.3,brilho=1,corBrilho='#9fe8ff'); E.a(k-.1,O,.3,'mola',ex=1.1,ey=1.1); E.fx(k-.1,fx if fx in('faisca','fumaca','agua','gelo') else 'faisca',d*.4,.65,h*.9,.3,1); E.reage(k,P,'festa'); E.som(t,'motor',.4,d*.8); E.som(k,'ding',.6,None,1.25); E.perto(t,O,0,1.05); E.geral(k,.35,z=8.2)
@m('quebra','O P','O quebra e desmonta na cara de P','So que no dia seguinte tudo desaba.')
def _(E,t,d,k,O,P,**o):
    h=E.poe(O,.65,larg=2.4,alt=2.6); E.poe(P,-1.25,z=.3,larg=1.3,alt=2.0,vira=1); E.a(t,O,treme=.7); E.a(k,O,treme=0); E.a(k,O,.5,'quica',rz=-1.35,y=.1); [E.fx(k+.15,f,.12,.9,.5,.5,1.2) for f in('caco','po')]; E.reage(k,P,'susto'); E.reage(k+.7,P,'triste'); E.som(t,'tique',.4); E.som(k,'metal',.7); E.bate(k+.2,1,.1,.24); E.geral(t,z=8.4); E.cam(k+.1,(.5,1.7,6.6),(.1,1.05,0),.25)
@m('prensa','O','uma prensa hidraulica gigante esmaga O','A prensa desce com mil toneladas em cima dele.')
def _(E,t,d,k,O,resiste=False,**o):
    h=E.poe(O,0,z=0,larg=1.7,alt=1.5); E.peca('prensa','prensa',x=0,y=0,z=0,altura=None); T=max(t+.5,k); E.a(t,'prensa',altura=3.5); E.O=[({**q,'altura':None} if q['id']=='prensa' else q) for q in E.O]; E.a(t,'prensa',T-t,'suave',altura=h+.02); E.a(T,O,treme=.8); E.a(T,'prensa',forca=1)
    if resiste: E.fx(T,'faisca',d*.45,0,h,.5,1.4); E.a(T,O,brilho=.8)
    else: E.a(T,'prensa',.7,'entra',altura=h*.22); E.a(T,O,.7,'entra',ey=.2,ex=1.45); E.fx(T+.5,'caco',.15,0,.3,.7,1.1)
    E.som(t,'motor',.5,d); E.som(T,'metal',.7); E.som(T+.5,'impacto',.9); E.treme(T,d-(T-t),.07); E.cam(t,(.6,2.1,8.8),(0,1.5,0)); E.cam(T-.1,(-.5,1.3,5.4),(0,.75,0),.3)
@m('testa','O1 O2','O1 cai em cima de O2 e causa uma reacao violenta','Voce joga gelo seco dentro da lava.')
def _(E,t,d,k,O1,O2,reacao='boom',**o):
    h=E.poe(O2,0,larg=3.0,alt=1.9); g=E.poe(O1,0,y=h*.75,z=.1,larg=1.3,alt=1.2); T=max(t+.4,k); E.a(t,O1,y=5.6); E.a(T-.4,O1,.4,'entra',y=h*.7); r=reacao if reacao in('boom','fumaca','agua','faisca','gelo','fogo') else 'boom'; E.fx(T,r,.3 if r=='boom' else d*.5,0,h*.85,.4,1.6); E.fx(T,'caco',.1,0,h*.8,.4); E.a(T+.1,O1,ver=0); E.a(T,O2,treme=1); E.som(T-.4,'assobio',.45,.4); E.som(T,'impacto',1); E.som(T,'vapor',.6,1); E.treme(T,.6,.3); E.geral(t,z=8.8,y=2.3); E.perto(T,O2,.15,1.15)
# ---- CORPO E MENTE ----
@m('raiox','orgao efeito rotulo','corpo em raio-X com um orgao aceso reagindo (acelera, queima, congela, escurece, brilha, incha, seca)','Seu coracao dispara e passa de cem batidas.','laboratorio')
def _(E,t,d,k,orgao='coracao',efeito='brilha',rotulo='',**o):
    E.a(t,'ambiente',noite=1); E.peca('raiox','raiox',x=0,y=0,z=0); E.a(t,'raiox',foco=orgao,efeito=efeito,forca=0,ry=-.35,esc=1); E.a(t,'raiox',d,'linear',ry=.35); E.a(max(t,k-.35),'raiox',.35,forca=1); y={'cerebro':3.7,'olhos':3.64,'pulmoes':2.6,'coracao':2.65,'estomago':2.2,'figado':2.27,'rins':2.05,'intestino':1.8,'ossos':2.2,'musculos':2.2}[orgao]; z=4.6 if orgao in('ossos','musculos') else 2.9; E.cam(t,(.4,2.4,7.4),(0,1.95,0)); E.cam(max(t+.25,k-.45),(.35,y+.1,z),(0,y-.2,0),.45,der=(-.05,0,-.12)); E.hud(k-.1,t+d-k+.1,'rotulo',texto=str(rotulo or orgao).upper()[:20],y=12)
    if efeito=='acelera': [E.som(t+j*.33,'pa',.5,None) for j in range(int(d/.33))]
    E.som(k-.3,{'queima':'chiado','congela':'chiado','incha':'sobe','escurece':'queda','seca':'queda'}.get(efeito,'ding'),.5,.7)
@m('dentro','lugar_interno A B','dentro do corpo: A (celula, virus, neuronio) avanca contra B','Os globulos brancos partem para cima do virus.')
def _(E,t,d,k,A,B,**o):
    E.poe(A,-1.1,y=1.2,larg=1.9,alt=1.9); E.poe(B,1.1,y=1.4,larg=1.5,alt=1.5)
    for j,c in enumerate(E.copia(A,4)): E.poe(c,-2.6+j*.3,y=.4+j*.95,z=-1.2+j*.2,larg=1.0,alt=1.0); E.a(t,c,d,'linear',x=E.ox-.2+j*.35)
    E.a(t,A,max(.2,k-t),'entra',x=E.ox+.35); E.a(k,B,.25,'sai',x=E.ox+1.9,rz=-1); E.a(k,B,treme=1); E.fx(k,'estrela',.12,.9,2,.8,1.2); E.som(t,'bolha',.5,d*.8); E.som(k,'impacto',.6); E.treme(k,.3,.14); E.geral(t,z=8.4,y=2.1); E.cam(k-.05,(.9,2.3,5.6),(.5,1.75,0),.2)
@m('pensa','P A','A aparece flutuando em volta da cabeca de P, como num pesadelo','Seu cerebro comeca a inventar um vulto no quarto.')
def _(E,t,d,k,P,A,**o):
    E.a(t,'ambiente',noite=1); E.poe(P,0,z=.5,larg=1.4,alt=1.9); E.reage(t,P,'medo'); cs=[A]+E.copia(A,2)
    for j,c in enumerate(cs): x=[0,-1.35,1.35][j]; y=[2.35,1.5,1.5][j]; tt=k-.2+j*.18; h=E.poe(c,x,y,-.9,larg=1.5,alt=1.45,vira=1 if x<=0 else -1,t=tt); e=h/2.15 if E.cast[c]['tipo']=='pessoa' else h; E.a(t,c,ver=0); E.a(tt,c,ver=1,esc=.05); E.a(tt,c,.3,'mola',esc=e); E.a(tt+.3,c,treme=.5,brilho=.6,corBrilho='#b48cff'); E.som(tt,'pop',.5,None,.6)
    E.som(t,'suspense',.6,d*.9); E.perto(t,P,0,1.15); E.geral(k-.15,.4,z=7.6,y=2)
# ---- RELATO ----
@m('fala','A B balao','A fala com B num balao de dialogo curto','Ele virou pra mim e falou: esse projeto e meu.')
def _(E,t,d,k,A,B,balao='...',**o):
    E.poe(A,-1.0,larg=1.6,alt=2.3,vira=1); E.poe(B,1.05,larg=1.6,alt=2.3,vira=-1); E.a(t,A,fala=1); E.pose(t,A,'apontar','malandra'); E.reage(k+.3,B,'susto' if d>1.6 else 'triste'); E.hud(k-.15,t+d-k+.15,'balao',texto=str(balao)[:46],x=40,y=33,rabo=34); E.som(k-.15,'pop',.5); E.geral(t,z=7.2,y=2.15); E.cam(t+d*.6,(.5,1.9,5.3),(.55,1.55,0),.35)
@m('humilha','P A','holofote em P sozinho enquanto varias pessoas riem em volta','A sala inteira comecou a rir de mim.')
def _(E,t,d,k,P,A,**o):
    E.a(t,'ambiente',noite=.8); E.poe(P,0,z=.6,larg=1.3,alt=1.9); E.reage(t,P,'triste'); E.peca('holofote','holofote',x=0,y=0,z=.6); cs=[A]+E.copia(A,4)
    for j,c in enumerate(cs): x=[-1.6,1.6,-.95,.95,0][j]; E.poe(c,x,0,[-.3,-.3,-1.7,-1.7,-2.4][j],larg=1.3,alt=2.0,vira=1 if x<=0 else -1); E.pose(t,c,'festa' if j%2 else 'apontar','alegre')
    [E.som(t+j*.24,'pop',.3,None,.7+(j%3)*.2) for j in range(int(d/.24))]; E.geral(t,z=7.8); E.perto(t+d*.5,P,.5,1.05)
@m('prova','P O A','P mostra O na cara de A, que comeca a suar','Ai eu coloquei o contrato na mesa.')
def _(E,t,d,k,P,O,A,**o):
    E.poe(P,-1.2,larg=1.5,alt=2.3,vira=1); E.poe(A,1.25,larg=1.5,alt=2.2,vira=-1); E.pose(t,P,'apontar','malandra'); h=E.poe(O,0,y=1.0,z=.5,larg=1.15,alt=1.2,ver=0); E.a(k-.1,O,ver=1,esc=.05); E.a(k-.1,O,.25,'mola',esc=h); E.a(k,O,.2,brilho=1); E.reage(k+.15,A,'susto'); E.a(k+.2,A,.5,ex=.85,ey=.85); E.som(k-.1,'impacto',.7); E.som(k,'ding',.5); E.geral(t,z=7.6,y=2); E.perto(k,O,.15,1.5); E.perto(k+.75,A,.25,1.05)
@m('expulsa','A B texto','A chuta B, que sai voando da tela, com um carimbo na tela','O diretor mandou ele embora na hora.')
def _(E,t,d,k,A,B,texto='DEMITIDO',**o):
    E.poe(A,-.95,larg=1.6,alt=2.3,vira=1); E.poe(B,.75,larg=1.5,alt=2.2,vira=-1); E.reage(t,B,'medo'); E.reage(t,A,'aponta'); E.a(k-.15,A,.15,'entra',x=E.ox+.1); E.pose(k,B,'voar','susto'); E.a(k,B,.75,'linear',x=E.ox+6.5,rz=-14); E.a(k,B,.35,'sai',y=3); E.bate(k,.6,1,.28); E.som(k,'sobe',.5,.6); E.reage(k+.3,A,'festa'); E.hud(k+.3,t+d-k-.3,'carimbo',texto=str(texto or 'FORA').upper()[:12]); E.som(k+.3,'metal',.5); E.geral(t,z=7.9); E.geral(k+.35,.3,z=6.9,x=-.3)
@m('chat','nome mensagens','tela de celular com conversa: as mensagens aparecem uma por uma','Ele me mandou mensagem as tres da manha.')
def _(E,t,d,k,P=None,nome='Chefe',mensagens=(),**o):
    ms=[dict(t=str(x.get('texto',''))[:60],eu=bool(x.get('eu'))) for x in list(mensagens)[:4] if isinstance(x,dict)]; ps=max(.45,(d-.6)/max(1,len(ms))); E.hud(t,d,'chat',nome=str(nome)[:16] or 'Chefe',msgs=ms,passo=ps); [E.som(t+.3+j*ps,'pop',.55,None,1.1 if x['eu'] else .9) for j,x in enumerate(ms)]; E.geral(t,z=8)
@m('revela','O P','O surge brilhando no centro e P fica de boca aberta','Dentro da parede tinha um cofre cheio de ouro.')
def _(E,t,d,k,O,P,**o):
    E.poe(P,-1.3,z=.4,larg=1.3,alt=1.9,vira=1); h=E.poe(O,.6,larg=2.3,alt=2.2,ver=0); T=max(t+.25,min(k-.1,t+d*.32)) if t else .06; E.a(T,O,ver=1,esc=.05); E.a(T,O,.35,'mola',esc=h if E.cast[O]['tipo']!='pessoa' else h/2.15); E.a(T,O,.3,brilho=1); E.fx(T,'faisca',.5,.6,h*.5,.4,1.3); E.reage(T+.15,P,'susto'); E.som(t,'suspense',.45,max(.3,T-t)); E.som(T,'impacto',.6); E.som(T+.1,'ding',.6,None,1.3); t and E.perto(t,P,0,1.1); E.geral(T if t else 0,.25 if t else 0,z=8); E.perto(T+.9,O,.4,1.4)
@m('sobe','P A','P escapa subindo para o alto enquanto A fica embaixo','No ultimo segundo voce agarra a corda e sobe.')
def _(E,t,d,k,P,A,**o):
    E.poe(A,0,z=-.5,larg=2.6,alt=2.0,vira=1); E.a(t,A,boca=1); E.poe(P,0,y=1.2,z=.4,larg=1.3,alt=1.8); E.peca('corda','montado',dict(partes=[dict(forma='cilindro',tam=[.09,9,.09],pos=[0,4.5,0],cor='#c9a05a')]),x=.05,y=1.8,z=.4); E.pose(t,P,'festa','esforco'); E.a(t,P,d*.95,y=3.4); E.som(t,'sobe',.5,d*.8); E.reage(k,P,'festa'); E.cam(t,(.5,2.2,8.4),(0,1.7,0),der=(0,.35,-.1))
@m('panico_geral','P','terremoto: uma multidao corre para todo lado','A cidade inteira sai correndo.')
def _(E,t,d,k,P,**o):
    for j,c in enumerate([P]+E.copia(P,5)): x=[0,-1.5,1.5,-.8,.8,0][j]; z=[.9,.2,.1,-1.2,-1.4,-2.6][j]; dr=1 if j%2 else -1; E.poe(c,x,0,z,larg=1.1,alt=1.8,vira=dr); E.pose(t,c,'panico','medo'); E.a(t,c,d,'linear',x=E.ox+x+dr*(1.1 if j else .2)); [E.a(t+q*.26,c,.13,'sai',y=.2) or E.a(t+q*.26+.13,c,.12,'entra',y=0) for q in range(int(d/.26))]
    E.treme(t,d,.13); E.som(t,'grave',.8,d); E.som(t,'alerta',.3); E.fx(t,'pedra',d*.85,0,5,-.4,1.2,area=[4.5,.4,2.5]); E.geral(t,z=8.4); E.perto(t+d*.5,P,.3,1.4)
@m('apagao','P','as luzes da cidade vao apagando ate o escuro total','A cidade inteira fica sem luz.','rua')
def _(E,t,d,k,P,acende=False,**o):
    E.a(t,'ambiente',noite=1); E.peca('cidade','cidade',dict(z0=-14),x=0,y=0,z=0,luz=0); a,b=(0,1) if acende else (1,0); E.a(t,'cidade',luz=a); E.a(t+.2,'cidade',d*.7,luz=b); E.poe(P,0,z=1,larg=1.4,alt=1.9); E.reage(t,P,'festa' if acende else 'medo'); [E.som(t+.2+j*d*.2,'impacto' if not acende else 'ding',.35) for j in range(4)]; E.cam(t,(0,9,17),(0,3.2,-14)); E.perto(t+d*.68,P,.5,1.5)
@m('voa_tudo','P O','tudo e arrancado do chao e sai voando de lado: pessoas e objetos O, com a camera sendo arrastada','A Terra freia, e voce sai voando a mil por hora.')
def _(E,t,d,k,P,O,**o):
    T=t+.18 if t==0 else max(t+.2,k-.2); c=[P]+E.copia(P,3)+[O]+E.copia(O,4); E.treme(t,d,.16); E.som(t,'grave',.9,d); E.som(T,'vento',.9,d-.2); E.som(T,'impacto',.8)
    for j,i in enumerate(c):
        gente=j<4; x=[0,-1.5,1.4,-.7,-2.6,-4.2,-6,-5,-7.4][j]; z=[.9,.1,-.3,-1.4,-1.6,.4,-2.2,-.6,-1.2][j]; y=0 if j<5 else [0,0,0,0,0,1.8,.6,3,2.2][j]; h=E.poe(i,x,y,z,larg=1.2 if gente else 2.2,alt=1.9 if gente else 1.7,vira=1); tt=T+.05*j; E.pose(t,i,'panico','susto'); E.pose(tt,i,'voar','medo'); dd=max(.9,d*.75)
        if j==0: E.a(tt,i,d-(tt-t),'linear',x=E.ox+1.2,rz=-5); E.a(tt,i,.5,'sai',y=1.5)
        else: E.a(tt,i,dd,'entra',x=E.ox+9+j*.6); E.a(tt,i,dd,'linear',rz=-6-j); E.a(tt,i,dd*.6,'sai',y=y+1.2+(j%3)*.8)
    E.fx(T,'po',d*.8,-3,.4,.3,1.2,dir=[1,.25,0],vel=11,n=90,area=[2,2,3]); E.fx(T,'caco',d*.8,-3.4,.8,.2,1,dir=[1,.3,0],vel=12,n=70,area=[2,3,3]); E.geral(t,z=8.2); E.cam(T+.25,(1.7,2.1,7.2),(.6,1.5,0),.3,der=(.5,0,-.3)); E.cam(t+d*.62,(1.5,2.2,4.6),(1.0,2.0,0),.3)
# utilitarios que dependem do estado
def _solo(E,t,p): E.a(t,'lugar_corte',prof=p,agua=-99)
def _liq(E,tp):
    if E.l not in E.liq: i='liq_'+E.l; E.O.append(dict(id=i,tipo='liquido',opc=dict(tipo=tp),ini=dict(x=E.ox,nivel=0))); E.liq[E.l]=i
def _hp(E,t,i,dn):
    if i in E.hp: v=E.hp[i]; n=max(4,v-dn); E.dn.append((t,i,v,n)); E.hp[i]=n
Ep.solo=_solo; Ep.liquido=_liq; Ep.hp_dano=_hp
def compila(r,tempos,estilo):
    """roteiro do agente + tempos reais da narracao -> episodio.json"""
    cast={c['id']:c for c in r['elenco']}; E=Ep(cast,estilo); E.dn=[]; bs=tempos['batidas']
    if estilo.get('barras') and r.get('lutadores'): E.hp={i:100 for i in r['lutadores']}
    norm=D.nz; dur=tempos['duracao']
    for n,(b,tb) in enumerate(zip(r['batidas'],bs)):
        t,d=tb['ini'],tb['fim']-tb['ini']; M=MOM[b['momento']]; w=norm((b.get('palavra') or '').split()[0]) if (b.get('palavra') or '').strip() else ''; k=next((p[1] for p in tb['palavras'] if norm(p[0])==w),t+d*.4); k=min(max(k,t+.28),t+d*(.62 if n else .22)); s=dict(b.get('slots') or {}); b['momento'] in('tempo','vence','expulsa','planeta') and b.get('texto') and s.setdefault('texto',b['texto']); E.lugar(M['lug'] or b['lugar'],t); M['f'](E,t,d,k,**{**s,'lugar_interno':0}) 
        nq=len(E.T)
        if b.get('texto') and not any(t<=q['em']<t+d for q in E.T) and not any(t-.01<=h['em']<t+d and h['tipo'] in('contador','rotulo','carimbo','chat','balao') for h in E.H): E.txt(k,t+d-k,b['texto'][:16],y=17 if E.hp else 11)
    if r.get('gancho'): E.T=[q for q in E.T if q['em']>=bs[0]['fim']-.05]; L=max(len(x) for x in r['gancho'].split('|')); E.T.append(dict(em=-.3,dur=min(2.3,bs[0]['fim'])+.3,texto=r['gancho'].upper().replace('|','<br>'),tam=min(150,int(1560/max(8,L))),y=17 if E.hp else 7.5,cor=estilo.get('cor_gancho','#ffe11f'),rot=-2)); E.H=[h for h in E.H if not(h['em']<bs[0]['fim']-.05 and h['tipo'] in('rotulo','contador'))]
    if E.hp:
        a,b=r['lutadores']; mk=sorted({0,dur,*[x[0] for x in E.dn]}); nome=lambda i:str(cast[i].get('nome_tela') or cast[i].get('especie') or i).replace('_',' ').upper()[:13]; v={a:(-9,100,100),b:(-9,100,100)}
        for x,y in zip(mk,mk[1:]):
            for q in E.dn:
                if q[0]==x: v[q[1]]=(q[0],q[2],q[3])
            E.hud(x,y-x+.0,'barras',**{l:dict(nome=nome(i),t=v[i][0],de=v[i][1],ate=v[i][2]) for l,i in(('a',a),('b',b))})
    for o in E.O:
        if o.get('altura') is None: o.pop('altura',None)
    return dict(titulo=r.get('titulo',''),clima=r.get('clima') or estilo.get('clima','alegre'),estilo=dict(nome=estilo['nome'],filtro=estilo.get('filtro',''),vinheta=estilo.get('vinheta',0)),calmo=[],forte=[[bs[len(bs)//2]['ini'],bs[-2]['ini']]],lugares=E.LI,objetos=E.O,acoes=E.Q,camera=E.K,textos=E.T,tremores=E.TR,hud=E.H,sons=E.S)
if __name__=='__main__': print(len(MOM),'momentos:',*MOM)
