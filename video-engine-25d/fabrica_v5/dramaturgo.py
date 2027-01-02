"""Traduz o roteiro simples do agente (batidas) para o episodio.json do motor. Aqui ficam posicao, camera, efeitos e som."""
import json,re,unicodedata,sys; from pathlib import Path
A=Path(__file__).parent
def nz(s): return re.sub(r'[^a-z0-9]','',unicodedata.normalize('NFKD',str(s).lower()).encode('ascii','ignore').decode())
U=(A/'motor/universal.js').read_text('utf8')
ESPECIES=re.findall(r"(\w+): \['(?:quad|bipede|macaco|peixe|ave|inseto|cobra)'",U)
LUG={m[1]:m.groups()[1:] for m in re.finditer(r"(\w+): \[(?:'#[0-9a-f]+'|null), '(#\w+)', '(#\w+)', '(\w+)', \{([^\n]*?)\}\]",U)}
ML=(A/'motor/legado/megaObjectLibrary.js').read_text('utf8'); PRONTOS=re.findall(r'^  (\w+): \(',ML[ML.index('export const MEGA_OBJECTS'):ML.index('const ALIASES')],re.M)
ASTROS='terra lua marte sol jupiter saturno netuno venus meteoro buraco_negro'.split(); FORMAS='caixa cilindro cone bola anel meiabola'.split(); LIQ='agua lava areia lama sangue gosma'.split()
CHAPEUS=['','coroa','obra','cartola','farao','elmo','astronauta','palha','bone','medico','chifres']; PENT='curto longo crespo careca bobes'.split()
TAM=dict(mini=.55,pequeno=.95,medio=1.7,grande=2.7,gigante=4.4); POS='esquerda centro direita fundo alto'.split(); PLANOS='geral medio close baixo cima segue'.split()
POSES=dict(cava=('cavar','esforco'),panico=('panico','medo'),comemora=('festa','alegre'),aponta=('apontar','malandra'),assusta=('parada','susto'),sorri=('cintura','alegre'),trama=('cintura','malandra'),chora=('parada','triste'),orgulha=('cintura','orgulho'),fala=('cintura','alegre'))
MOV='aparece cai entra sai corre_ate ataca arremessa pula cresce encolhe treme gira explode pega_fogo solta_fumaca solta_agua solta_faisca congela brilha tomba afunda sobe desaparece'.split()
AMB='terremoto escurece clareia inunda esvazia'.split(); CLIMAS='alegre suspense epico leve'.split()
LG=dict(crocodilo=3.3,elefante=1.35,peixe=1.9,tubarao=1.9,baleia=1.9,gorila=.9,macaco=.8,dinossauro=1.15,cavalo=1.15,aranha=1.5)
LP=dict(sedan_car=2.2,supercar=2.4,train=3,cargo_ship=2.4,airplane=2.2,water_truck=1.9,dump_truck=1.8,school_bus=2,excavator=1.8,ladder=.4,rocket=.5,pine_tree=.6,hospital_bed=2)
def larg(e):
    t=e['tipo']
    if t=='pessoa': return .62
    if t=='bicho': return LG.get(e['especie'],1.55)
    if t=='montado':
        ps=e['partes']; w=max(p['pos'][0]+p['tam'][0]/2 for p in ps)-min(p['pos'][0]-p['tam'][0]/2 for p in ps); h=max(p['pos'][1]+p['tam'][1]/2 for p in ps)-min(p['pos'][1]-p['tam'][1]/2 for p in ps); return max(.3,min(4,w/max(.05,h)))
    if t=='astro': return 2.3 if e['nome'] in('saturno','buraco_negro') else 1
    return LP.get(e.get('nome'),1.15)

def validar(r):
    """Devolve lista de erros em portugues; o agente recebe e corrige."""
    E=[]; e=E.append
    if not isinstance(r,dict) or not isinstance(r.get('batidas'),list): return ['JSON precisa ter "elenco" e "batidas".']
    ids={}
    for c in r.get('elenco') or []:
        i=c.get('id'); t=c.get('tipo')
        if not re.fullmatch(r'[a-z_]+\d*',str(i or '')): e(f'id invalido: {i} (use letras minusculas)'); continue
        ids[i]=c
        if t not in('pessoa','bicho','pronto','montado','astro'): e(f'{i}: tipo "{t}" nao existe')
        if t=='bicho' and c.get('especie') not in ESPECIES: e(f'{i}: especie "{c.get("especie")}" nao existe; use uma de {ESPECIES} ou monte com tipo montado')
        if t=='pronto' and c.get('nome') not in PRONTOS: e(f'{i}: objeto pronto "{c.get("nome")}" nao existe; escolha da lista ou use tipo "montado" com formas')
        if t=='astro' and c.get('nome') not in ASTROS: e(f'{i}: astro "{c.get("nome")}" nao existe; use {ASTROS}')
        if t=='montado':
            ps=c.get('partes') or []
            if len(ps)<3: e(f'{i}: objeto montado precisa de 3 a 14 partes para ser reconhecivel')
            for p in ps:
                try: assert p['forma'] in FORMAS and len(p['tam'])==3 and len(p['pos'])==3 and all(isinstance(v,(int,float)) for v in p['tam']+p['pos']) and min(p['tam'])>0 and re.fullmatch('#[0-9a-fA-F]{6}',p['cor'])
                except Exception: e(f'{i}: parte invalida {json.dumps(p,ensure_ascii=False)[:110]} (forma {FORMAS}, tam [l,a,p]>0, pos [x,y,z], cor #rrggbb)'); break
        if c.get('tamanho') not in TAM: e(f'{i}: tamanho deve ser {list(TAM)}')
    bs=r['batidas']; n=sum(len(str(b.get('fala','')).split()) for b in bs)
    if not 11<=len(bs)<=16: e(f'sao {len(bs)} batidas; precisa de 11 a 16')
    if not 100<=n<=175: e(f'narracao tem {n} palavras; precisa de 105 a 165')
    usados=set(); lug=[]; pl=[]
    for k,b in enumerate(bs,1):
        f=str(b.get('fala','')); pal=[nz(w) for w in f.split()]; L=b.get('lugar'); lug.append(L); tag=f'batida {k}'
        if L not in LUG: e(f'{tag}: lugar "{L}" nao existe; use {list(LUG)}')
        if not (2 if k==len(bs) else 4)<=len(pal)<=20: e(f'{tag}: fala com {len(pal)} palavras; use 5 a 18')
        em=b.get('em_cena') or []; 
        for p in em:
            if p.get('id') not in ids: e(f'{tag}: em_cena usa id "{p.get("id")}" que nao esta no elenco')
            if p.get('pos') not in POS: e(f'{tag}: pos "{p.get("pos")}" invalida; use {POS}')
            usados.add(p.get('id'))
        if not 1<=len(em)<=5: e(f'{tag}: em_cena deve ter 1 a 5 itens')
        cen={p.get('id') for p in em}; ac=b.get('acoes') or []
        if not ac: e(f'{tag}: sem acao visivel')
        if len(ac)>6: e(f'{tag}: no maximo 6 acoes')
        vis=0
        for a in ac:
            q,v=a.get('quem'),a.get('faz')
            if q=='ambiente':
                if v not in AMB: e(f'{tag}: ambiente nao faz "{v}"; use {AMB}')
                if v=='inunda' and a.get('com') not in LIQ: e(f'{tag}: inunda precisa de "com" em {LIQ}')
                vis+=1
            else:
                if q not in cen: e(f'{tag}: "{q}" age mas nao esta em_cena'); continue
                if v in POSES:
                    if ids.get(q,{}).get('tipo')!='pessoa': e(f'{tag}: "{v}" e so para pessoa; {q} deve usar {MOV}')
                    vis+=v in('cava','panico','comemora')
                elif v not in MOV: e(f'{tag}: acao "{v}" nao existe; use {MOV} ou, para pessoa, {list(POSES)}')
                else: vis+=1
                if v in('corre_ate','ataca') and a.get('com') not in cen-{q}: e(f'{tag}: {v} precisa de "com" = outro id em_cena')
            if a.get('palavra') and nz(a['palavra'].split()[0]) not in pal: e(f'{tag}: palavra "{a["palavra"]}" nao esta na fala')
        mo=b.get('mostra') or []
        if not mo: e(f'{tag}: falta "mostra": diga que id representa qual palavra da fala')
        for m in mo:
            if m.get('id') not in cen: e(f'{tag}: a fala cita "{m.get("palavra")}" mas "{m.get("id")}" nao esta em_cena')
            elif not m.get('palavra') or nz(str(m['palavra']).split()[0]) not in pal: e(f'{tag}: mostra.palavra "{m.get("palavra")}" nao esta na fala')
        if ac and not vis: e(f'{tag}: so tem pose; inclua um movimento que MUDE a cena (cai, ataca, cresce, inunda, explode...)')
        if b.get('plano') not in PLANOS: e(f'{tag}: plano deve ser {PLANOS}')
        if b.get('foco') not in cen: e(f'{tag}: foco "{b.get("foco")}" precisa estar em_cena')
        pl.append(b.get('plano')); tx=b.get('texto')
        if tx and len(tx)>16: e(f'{tag}: texto na tela com mais de 16 letras')
    if bs and not (bs[0].get('acoes') or [{}])[0].get('faz') in set(MOV+['cava','panico'])-{'treme'} : e('batida 1: a PRIMEIRA acao precisa ser um movimento forte acontecendo no quadro 0')
    if len(pl)>3 and len(set(pl))<4: e('use pelo menos 4 planos diferentes no video')
    for i in range(len(pl)-2):
        if pl[i]==pl[i+1]==pl[i+2] and lug[i]==lug[i+1]==lug[i+2]: e(f'batidas {i+1}-{i+3}: mesmo plano 3 vezes seguidas')
    vs=[a.get('faz') for b in bs for a in (b.get('acoes') or [])]
    if vs and len(set(vs))<8: e(f'so {len(set(vs))} acoes diferentes; use pelo menos 8')
    if len(ids)<5: e('elenco pequeno: use 5 a 9 itens, incluindo os OBJETOS citados nas falas (monte os que faltarem)')
    if sum(c.get('tipo')!='pessoa' for c in ids.values())<3: e('faltam objetos: pelo menos 3 itens do elenco que nao sejam pessoa')
    if bs and sum(len(b.get('em_cena') or [])>1 for b in bs)<len(bs)*.6: e('cenas vazias: em pelo menos 60% das batidas coloque 2 ou mais itens em_cena')
    for i in ids:
        if i not in usados: e(f'elenco "{i}" nunca aparece')
    if r.get('clima') not in CLIMAS: e(f'clima deve ser {CLIMAS}')
    if bs and re.search(r'(inscrev|curta|comente|compartilh)',' '.join(b.get('fala','') for b in bs),re.I): e('proibido pedir curtida ou inscricao')
    if bs and not bs[-1].get('fala','').strip().endswith(':'): e('a ultima fala deve terminar com ":" e emendar na primeira fala (loop)')
    return E

def traduzir(r):
    O=[];Q=[];K=[];T=[];S=[];TR=[]; ids={c['id']:c for c in r['elenco']}; nome=lambda i:'b'+chr(97+i//26)+chr(97+i%26)
    def a(em,al,dur=0,cv='suave',**f): Q.append(dict(em=em,alvo=al,dur=dur,curva=cv,faz=f))
    def s(em,som,vol=.5,dur=None,tom=1): S.append(dict(em=em,som=som,vol=vol,dur=dur,tom=tom))
    def tr(em,d,f): TR.append(dict(em=em,dur=d,forca=f))
    lugs=[]; [lugs.append(b['lugar']) for b in r['batidas'] if b['lugar'] not in lugs]; LX={l:i*300 for i,l in enumerate(lugs)}; LI=[]; cnt=[0]
    O.append(dict(id='ambiente',tipo='dados',ini=dict(noite=0,entardecer=0)))
    for l in lugs:
        ca,cb,modo,ex=LUG[l]; O.append(dict(id='lugar_'+l,tipo='lugar',opc=dict(tipo=l),ini=dict(x=LX[l]))); LI.append(dict(x=LX[l],ceu=[ca,cb],escuro='estrela' in ex or l in('corpo','cerebro','fundo_mar'),noite=0,dentro=modo=='dentro'))
    H={}; PES={}
    for c in r['elenco']:
        i,t=c['id'],c['tipo']; h=TAM[c['tamanho']]; op={k:v for k,v in c.items() if k not in('id','tipo','tamanho')}
        if t=='pessoa':
            op=dict(traje=c.get('traje') if c.get('traje') in('terno','jaleco') else '',pele=c.get('pele','#b9744a'),roupa=c.get('roupa','#3f7fd6'),detalhe=c.get('detalhe','#ffd23f'),cabelo=c.get('cabelo','#3a2418'),sapato='#3a2a2a',oculos=bool(c.get('oculos')),estilo='vo' if c.get('penteado')=='bobes' else 'x',chapeu=c.get('chapeu') if c.get('chapeu') in CHAPEUS else '',penteado=c.get('penteado','curto'),barba=bool(c.get('barba')),calca=c.get('calca',''))
            op={k:v for k,v in op.items() if not(k in('pele','roupa','detalhe','cabelo','calca') and v and not re.fullmatch('#[0-9a-fA-F]{6}',str(v)))}
        H[i]=h; O.append(dict(id=i,tipo=t,opc=op,**({} if t=='pessoa' else {'altura':h}),ini=dict(ver=0,**(dict(pose='parada',cara='neutra') if t=='pessoa' else {})))); PES[i]=h/2.1 if t=='pessoa' else 1
    W={i:H[i]*larg(c) for i,c in ids.items()}
    def em(tag,t0,dur,x,y,z,**opc):
        cnt[0]+=1; i=f'e_{tag}{cnt[0]}'; O.append(dict(id=i,tipo='emissor',opc=opc,ini=dict(x=x,y=y,z=z,ver=0,fluxo=0))); a(t0,i,ver=1,fluxo=1); a(soma(t0,dur),i,fluxo=0); a(soma(t0,dur+opc.get('vida',1)+.05),i,ver=0); return i
    def soma(t,d):
        m=re.match(r'^(.*?)([+-][\d.]+)?$',t); return f"{m[1]}{float(m[2] or 0)+d:+.2f}"
    liqs={}; sumidos=set(); esc_mem={}
    for k,b in enumerate(r['batidas']):
        n=nome(k); ox=LX[b['lugar']]; pal=[nz(w) for w in b['fala'].split()]; est=len(pal)/3.1; cena=b['em_cena']; X={};Y={};Z={}
        # posicoes: lados afastados pela largura real, fundo atras, alto flutuando
        for p in cena:
            i=p['id']; w=W[i]*esc_mem.get(i,1); q=p['pos']; same=[c['id'] for c in cena if c['pos']==q]; j=same.index(i)
            X[i]=ox+dict(esquerda=-1,centro=0,direita=1,fundo=0,alto=0)[q]*(max(.95,w/2+.25)+j*w*.9) + (j*1.3*(-1)**j if q in('centro','fundo','alto') else 0); Y[i]=dict(alto=max(2.5,4.2-H[i]*.45)).get(q,0.); Z[i]=dict(fundo=-3.1,centro=-.35,alto=-1.6).get(q,0.)
            if b['lugar']=='espaco' and q!='alto': Y[i]=.4
        for i in ids:
            if i not in X: a(n,i,ver=0)
        lq='liq_'+b['lugar']
        if lq in liqs: a(n,lq,.5,nivel=.28)
        pri={}
        for ac in b['acoes']: pri.setdefault(ac['quem'],ac['faz'])
        cx=sum(X.values())/len(X)
        for i in X:
            t=ids[i]['tipo']; lado=1 if X[i]<=cx+.01 else -1; base=dict(x=X[i],y=Y[i],z=Z[i],esc=PES[i]*esc_mem.get(i,1),ver=0 if pri.get(i) in('aparece','cai','entra') else 1,rz=0,treme=0,gelo=0,brilho=0,anda=0)
            if t=='pessoa': base.update(ry=0 if len(X)==1 else .45*lado*(abs(X[i]-cx)>.3),olhar=.5*lado if len(X)>1 else 0,suor=0,rx=0)
            elif t=='bicho': base.update(ry=0 if lado>0 else 3.1416,boca=0)
            else: base.update(ry=0)
            a(n,i,**base)
            if t=='pessoa' and pri.get(i) not in POSES: a(n,i,pose='cintura',cara='neutra')
        ult=0
        for j,ac in enumerate(b['acoes']):
            q,v=ac['quem'],ac['faz']; w=nz((ac.get('palavra') or ' ').split()[0]) if (ac.get('palavra') or '').strip() else ''
            ix=pal.index(w) if w in pal else min(len(pal)-1,round(j*len(pal)/len(b['acoes']))); t0=n if (k==0 and j==0) else f'{n}/{ix}'; t0=soma(t0,0 if k==0 and j==0 else (-.1 if ix else 0))
            if q=='ambiente':
                if v=='terremoto': tr(t0,1.5,.16); s(t0,'grave',.7,1.6); em('pd',t0,1.2,ox,4.5,-1.5,cor=['#b8a48c','#8f7d68'],n=70,vida=1.2,vel=1,g=8,esp=.5,dir=[0,-1,0],area=[7,.5,3],forma='pedra',tam=[.05,.17])
                if v=='escurece': a(t0,'ambiente',.6,noite=1); s(t0,'suspense',.35,1.4)
                if v=='clareia': a(t0,'ambiente',.5,noite=0); s(t0,'ding',.4)
                if v in('inunda','esvazia'):
                    lid='liq_'+b['lugar']
                    if lid not in liqs and v=='inunda': liqs[lid]=ac['com']; O.append(dict(id=lid,tipo='liquido',opc=dict(tipo=ac['com']),ini=dict(x=ox,nivel=0)))
                    if lid in liqs: a(t0,lid,max(1.3,min(2.6,est*.7)),nivel=1.15 if v=='inunda' else 0); s(t0,'lava' if liqs[lid]=='lava' else 'agua',.55,1.8)
                    if v=='inunda' and lid in liqs and liqs[lid]!='agua': em('lq',t0,1.4,ox,5,-2.4,cor={'lava':['#ff6a1f','#ffb02e'],'areia':['#e5bd6e','#d0a452'],'lama':['#7a5230'],'sangue':['#c81e2e'],'gosma':['#6fe04a']}[liqs[lid]],n=150,vida=.9,vel=3,g=8,esp=.12,dir=[0,-1,0],area=[2.2,.3,1],tam=[.06,.16],tinta=.01)
                continue
            x,y,z,h,e0=X[q],Y[q],Z[q],H[q]*esc_mem.get(q,1),PES[q]*esc_mem.get(q,1); pe=ids[q]['tipo']=='pessoa'; lado=-1 if x<=cx+.01 and len(X)>1 else 1; fr=(x,y+h*.5,z+.4)
            bate=lambda t,px,f=.18:(s(t,'impacto',.75),tr(t,.35,f),em('po',t,.12,px,.1,z+.3,cor=['#d8cbb5','#b9a98f'],n=26,vida=.6,vel=3.6,g=4,esp=1.6,tam=[.08,.2],cresce=.7))
            if v in POSES:
                ps,ca=POSES[v]; a(t0,q,pose=ps,cara=ca); 
                if v=='panico': a(t0,q,.3,suor=1); s(t0,'alerta',.2)
                if v=='cava': em('tr',t0,1.8,x+.4,y+.1,z-.2,cor=['#8a5230','#b8683a'],n=40,vida=.8,vel=5,esp=1,dir=[.5,1,0],tam=[.05,.13],forma='pedra'); [s(soma(t0,.2+.48*m),'pa',.4) for m in range(3)]
                if v=='comemora': s(t0,'ding',.35)
                continue
            if pe: a(t0,q,**dict(zip(('pose','cara'),{'ataca':('apontar','esforco'),'corre_ate':('voar','esforco'),'sai':('voar','medo'),'arremessa':('voar','medo'),'cai':('voar','susto'),'pula':('festa','alegre'),'afunda':('panico','medo'),'sobe':('voar','susto'),'explode':('panico','susto'),'pega_fogo':('panico','medo'),'congela':('parada','susto'),'tomba':('parada','triste'),'treme':('panico','medo')}.get(v,('cintura','neutra')))))
            if v=='aparece': a(t0,q,ver=1,esc=.01 if k or j else e0*.7); a(t0,q,.28,'mola',esc=e0); s(t0,'pop',.5)
            if v=='cai': a(t0,q,ver=1,y=8.5 if k or j else y+1.9); a(t0,q,.42,'entra',y=y); s(t0,'assobio',.3,.4); bate(soma(t0,.42),x); pe and a(soma(t0,.5),q,pose='cintura',cara='susto')
            if v=='entra': a(t0,q,ver=1,x=ox+lado*(7 if k or j else 1.5),anda=1); a(t0,q,.55,'sai',x=x); a(soma(t0,.55),q,anda=0); s(t0,'sopro',.4,.5)
            if v=='sai': a(t0,q,anda=1,**({'ry':3.1416 if lado<0 else 0} if ids[q]['tipo']=='bicho' else {})); a(t0,q,.7,'entra',x=ox+lado*9); s(t0,'sopro',.4,.5)
            if v in('corre_ate','ataca'):
                al=ac['com']; d=(W[q]+W[al])*.36; xa=X[al]-d*(1 if X[al]>x else -1); dz=.35; a(t0,q,anda=1,boca=1); a(t0,q,.3 if v=='ataca' else .6,'entra' if v=='ataca' else 'suave',x=xa,z=Z[al]+dz,y=Y[al]); s(t0,'sopro',.45,.35)
                if v=='ataca':
                    ti=soma(t0,.3); dr=1 if X[al]>=x else -1; bate(ti,X[al],.24); em('es',ti,.1,X[al],Y[al]+H[al]*.6,Z[al]+.9,cor=['#ffd23f','#ffffff','#ff8a20'],n=26,vida=.45,vel=7,g=3,esp=2,tam=[.06,.15],brilha=.8); a(ti,al,.12,'sai',x=X[al]+dr*.45,rz=-dr*.28); a(soma(ti,.14),al,.35,'mola',x=X[al],rz=0); a(soma(ti,.3),q,.5,x=x,z=z,y=y); a(soma(ti,.8),q,anda=0,boca=0)
                    if ids[al]['tipo']=='pessoa': a(ti,al,pose='voar',cara='susto')
                else: a(soma(t0,.6),q,anda=0,boca=0); X[q]=xa; 
            if v=='arremessa': a(t0,q,.42,'sai',y=y+2.8); a(t0,q,.95,'linear',rz=-lado*6.28); a(soma(t0,.42),q,.5,'entra',y=y); s(t0,'sobe',.45,.4); bate(soma(t0,.92),x); a(soma(t0,.96),q,rz=0)
            if v=='pula': a(t0,q,.22,'sai',y=y+1.1); a(soma(t0,.22),q,.24,'entra',y=y); s(t0,'pop',.4)
            if v in('cresce','encolhe'): f=1.55 if v=='cresce' else .5; esc_mem[q]=max(.3,min(1.9,esc_mem.get(q,1)*f)); a(t0,q,.6,'mola',esc=PES[q]*esc_mem[q]); s(t0,'sobe' if v=='cresce' else 'queda',.45,.55)
            if v=='treme': a(t0,q,treme=1); a(soma(t0,1.5),q,treme=0); s(t0,'grave',.4,1.3)
            if v=='gira': a(t0,q,1.2,'suave',ry=6.283+(3.1416 if ids[q]['tipo']=='bicho' and lado>0 and len(X)>1 else 0)); s(t0,'sopro',.45,.9)
            if v=='explode': a(t0,q,treme=1); a(soma(t0,.18),q,ver=0); ti=soma(t0,.18); s(ti,'impacto',1); s(ti,'vapor',.6,1); tr(ti,.7,.36); em('ex',ti,.12,*fr,cor=['#ffb02e','#ff6a1f','#fff0b0'],n=60,vida=.7,vel=8,g=2,esp=2.4,tam=[.14,.4],brilha=1,cresce=.9); em('ec',ti,.12,*fr,cor=['#4a4046','#6b5d60'],n=40,vida=1.1,vel=9,g=9,esp=2.2,tam=[.06,.2],forma='pedra')
            if v=='pega_fogo': em('fg',t0,max(1.4,est),x,y+h*.35,z+.3,cor=['#ffb02e','#ff6a1f','#ffe27a'],n=90,vida=.6,vel=3,g=-3,esp=.5,area=[W[q]*.6,h*.4,.4],tam=[.09,.24],brilha=1.1,cresce=.6,tinta=.012); s(t0,'chiado',.45,1.3); ids[q]['tipo']=='astro' and a(t0,q,.8,fogo=1)
            if v=='solta_fumaca': em('fm',t0,1.4,x,y+h*.9,z,cor=['#ffffff','#e6ecf1'],n=70,vida=1.1,vel=4.5,g=-1,esp=.4,tam=[.14,.34],cresce=1.2,tinta=.025); s(t0,'vapor',.45,1.2)
            if v=='solta_agua': em('ag',t0,1.3,x,y+h*.85,z+.2,cor=['#4cc4ff','#8fe0ff'],n=110,vida=.9,vel=7,g=12,esp=.5,tam=[.05,.14]); s(t0,'jato',.5,1.2)
            if v=='solta_faisca': em('fa',t0,1.1,*fr,cor=['#ffd23f','#fff3b0'],n=70,vida=.5,vel=7,g=9,esp=1.6,tam=[.03,.08],brilha=1.2,tinta=0); s(t0,'chiado',.4,.8)
            if v=='congela': a(t0,q,.45,'sai',gelo=1); s(t0,'ding',.5,None,1.6); s(t0,'chiado',.35,.5)
            if v=='brilha': a(t0,q,.3,brilho=1); s(t0,'ding',.5,None,1.25)
            if v=='tomba': a(t0,q,.5,'quica',rz=-lado*1.45 if lado else 1.45,y=y+.12); s(soma(t0,.2),'impacto',.6); tr(soma(t0,.2),.25,.1)
            if v=='afunda': a(t0,q,1.1,'entra',y=y-h*1.15); s(t0,'queda',.45,.9)
            if v=='sobe': a(t0,q,1.0,'suave',y=y+2.6); s(t0,'sobe',.45,.8)
            if v=='desaparece': a(t0,q,.22,'entra',esc=.01); a(soma(t0,.23),q,ver=0); s(t0,'pop',.45,None,.7)
        # CAMERA: enquadra pelo tamanho real e corta de novo no meio da batida
        f=b['foco']; hf=H[f]*esc_mem.get(f,1); wf=W[f]*esc_mem.get(f,1); dentro=LUG[b['lugar']][2]=='dentro'; lim=11.5 if dentro else 30
        ex=[X[i]-W[i]*esc_mem.get(i,1)/2 for i in X]+[X[i]+W[i]*esc_mem.get(i,1)/2 for i in X]; vao=max(ex)-min(ex); topo=max(Y[i]+H[i]*esc_mem.get(i,1) for i in X)
        def cam(p,t,m=0,**kw):
            X0,Y0=X[f],Y[f]+hf*.5; dG=min(lim,max(5.8,vao*2.75,topo*1.75)); dM=min(lim,max(4.3,hf*2.35,wf*2.75)); dC=min(lim,max(2.7,hf*1.35,wf*1.9)); cg=(max(ex)+min(ex))/2
            P=dict(geral=([cg,1.9,dG],[cg,min(2.2,topo*.34),0]),medio=([X0+.5,Y0+.45,Z[f]+dM],[X0,Y0-dM*.055,Z[f]]),close=([X0-.25,Y[f]+hf*.68,Z[f]+dC],[X0,Y[f]+hf*.62-dC*.07,Z[f]]),baixo=([X0-.9,.45,Z[f]+dM*.95],[X0,Y0+.05*dM,Z[f]]),cima=([cg,dG*.62+1,dG*.72],[cg,.2,-.4]),segue=([0,hf*.5+.5,dM+.5],[0,hf*.5-dM*.05,0]))[p]
            c=dict(em=t,pos=[round(v,2) for v in P[0]],olhar=[round(v,2) for v in P[1]],deriva=[.06*(-1)**k,0,-.28],**kw)
            if p=='segue': c['segue']=f
            K.append(c)
        cam(b['plano'],0 if k==0 else n)
        if len(pal)>=9:
            alt={'geral':'medio','medio':'geral' if len(X)>1 else 'close','close':'geral','baixo':'geral','cima':'medio','segue':'geral'}[b['plano']]; cam(alt,f'{n}/{len(pal)//2+1}',dur=.32,curva='sai')
        if b.get('texto'):
            w=nz((b.get('texto_palavra') or '').split()[0]) if (b.get('texto_palavra') or '').strip() else ''; T.append(dict(em=f'{n}/{pal.index(w) if w in pal else len(pal)//2}',dur=1.15,texto=b['texto'].upper(),cor=['#ffd23f','#ff7a1a','#8fe0ff','#6dff7a'][k%4],y=10,tam=min(165,int(1500/max(8,len(b['texto'])))),rot=(-3,3)[k%2]))
    N=len(r['batidas']); ep=dict(titulo=r.get('titulo',''),clima=r['clima'],calmo=[],forte=[[nome(N//2),nome(N-2)]],lugares=LI,objetos=O,acoes=Q,camera=K,textos=T,tremores=TR,sons=S)
    rot=dict(titulo=r.get('titulo',''),voz=r.get('voz','pt-BR-AntonioNeural'),ritmo='+16%',batidas=[dict(id=nome(i),fala=b['fala']) for i,b in enumerate(r['batidas'])])
    return ep,rot
if __name__=='__main__': print(len(ESPECIES),'bichos',len(PRONTOS),'prontos',len(LUG),'lugares',list(LUG))
