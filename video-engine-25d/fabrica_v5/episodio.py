"""Gera episodio.json (so dados). Um agente pode escrever o JSON direto; aqui uso Python para encurtar."""
import json; from pathlib import Path
O=[];A=[];K=[];T=[];Q=[]
def o(id,tipo,opc=None,**ini): O.append(dict(id=id,tipo=tipo,opc=opc or {},ini=ini))
def a(em,alvo,dur=0,curva='suave',**faz): A.append(dict(em=em,alvo=alvo,dur=dur,curva=curva,faz=faz))
def c(em,pos,olhar,**k): K.append(dict(em=em,pos=pos,olhar=olhar,**k))
def tx(em,dur,texto,**k): T.append(dict(em=em,dur=dur,texto=texto,**k))
def tr(em,dur,f): Q.append(dict(em=em,dur=dur,forca=f))
terra=[[0,'#8a5230'],[-.9,'#b8683a'],[-7,'#a0522f'],[-14,'#8b7a72'],[-26,'#6b5f68'],[-37,'#57404a']]
o('ambiente','dados',noite=0,entardecer=0); o('medidor','dados',ver=0,metros=0,temp=25)
o('solo','solo',dict(camadas=terra),prof=.7,agua=-99); o('quintal','quintal'); o('casa','casa',x=-1.1,z=-5,luz=0)
o('vo','pessoa',y=-.7,z=-.75,pose='cavar',cara='esforco',suor=0,fala=0,olhar=0); o('tatu','tatu',x=-2.1,y=-3.1,z=.35,esc=.8)
o('tubo','tubo',dict(comp=47),y=60,z=-.75,ver=0); o('broca','broca',y=8,z=-.7,ver=0,giro=0,esc=.98); o('turbina','turbina',y=14,z=-.1,ver=0,giro=0,luz=0)
o('cond','condensador',x=-1.95,y=1.1,z=.1,ver=0,nivel=.1,pinga=1); o('volta','cano',dict(pts=[[-1.95,.1,.1],[-1.95,-1.3,.1],[-1.8,-1.9,.1],[-1.1,-2.3,.1],[-.5,-2.9,0],[-.35,-3.8,-.1],[-.35,-6,-.1],[-.35,-12,-.1],[-.35,-30,-.1],[-.35,-46,-.1]]),ver=0,fluxo=0)
o('ida','cano',dict(pts=[[-.9,2.2,0],[-1.4,2.7,0],[-1.95,2.6,.1],[-1.95,2.0,.1]],cor='#e88848',fluido='#ffffff',r=.17),ver=0,fluxo=0)
o('cidade','cidade',ver=0,luz=0)
for i,(x,z) in enumerate([(-4.6,-8.5),(3.6,-8.5),(-4.6,-20),(3.6,-20)]): o(f'poste{i}','poste',x=x,z=z,ver=0,luz=0)
o('pterra','emissor',dict(cor=['#8a5230','#b8683a','#6f4026'],forma='pedra',n=46,vida=.8,vel=5.4,esp=1.0,dir=[.55,1,.05],tam=[.05,.13]),x=.45,y=-.6,z=-.95,fluxo=.9)
o('pagua','emissor',dict(cor=['#4cc4ff','#8fe0ff','#2f9fee'],n=150,vida=1.1,vel=9.5,g=13,esp=.34,tam=[.06,.17]),z=-.6,fluxo=0)
for s in(-1,1): o(f'jato{s}','emissor',dict(cor=['#4cc4ff','#8fe0ff'],n=70,vida=.42,vel=3.6,g=8,esp=.16,dir=[-s,.35,-.25],tam=[.05,.13]),x=s*1.0,y=-2.3,z=-.45,fluxo=0)
o('pvapor','emissor',dict(cor=['#ffffff','#eef6fb','#dfeaf2'],n=230,vida=1.15,vel=15,g=2,esp=.26,tam=[.24,.55],cresce=1.5,tinta=.035),z=-.6,fluxo=0)
o('pfaisca','emissor',dict(cor=['#ffd23f','#fff3b0','#ff8a20'],n=90,vida=.5,vel=8,g=10,esp=1.3,tam=[.03,.08],brilha=1.2,tinta=0),z=-.2,fluxo=0)
o('plava','emissor',dict(cor=['#ff6a1f','#ffb02e','#ff3d0a'],n=90,vida=1.1,vel=10,g=12,esp=.6,tam=[.08,.26],brilha=.9),y=-46.3,z=-.4,fluxo=0,area=0)
o('desce','emissor',dict(cor=['#4cc4ff','#8fe0ff'],n=160,vida=.5,vel=17,g=10,esp=.05,dir=[0,-1,0],tam=[.08,.19],area=[.5,.4,.3]),z=-.45,fluxo=0)
o('fogo','luz',y=-45,z=1.5,forca=0)
# Islandia (mesmo motor, outro lugar)
X=200
neve=[[0,'#e9f1f8'],[-1,'#8b94a6'],[-7,'#6f7787'],[-13,'#5c6070'],[-19,'#4d4a5c'],[-25,'#4a3844']]
o('solo2','solo',dict(camadas=neve,topo='#f4f9ff',lavaY=-16,larg=.62,neve=True),x=X,prof=2); o('torre','torrePerf',x=X); o('broca2','broca',dict(haste=24),x=X,y=-2,z=-.6,esc=.9,giro=0)
o('neve','emissor',dict(cor=['#ffffff'],n=150,vida=3,vel=1.6,g=.4,esp=.6,dir=[-.4,-1,0],tam=[.03,.07],area=[9,1,6],tinta=0),x=X,y=6.5,z=1,fluxo=1); o('lava2','emissor',dict(cor=['#ff6a1f','#ffb02e','#ff3d0a'],n=90,vida=1,vel=9,g=12,esp=.6,tam=[.08,.24],brilha=.9),x=X,y=-16,z=-.3,fluxo=0)
o('vap2','emissor',dict(cor=['#ffffff','#eaf2fa'],n=100,vida=1.5,vel=9,g=1,esp=.22,tam=[.2,.45],cresce=1.4,tinta=.035),x=X,y=.5,z=-.6,fluxo=0)

# GANCHO: ja comeca cavando; depois despenca ate o magma
a(0,'solo',1.7,'linear',prof=2.1); a(0,'vo',1.7,'linear',y=-2.1); a(0,'pterra',1.7,'linear',y=-2.0)
a('gancho/8','solo',1.3,'entra',prof=45.6); a('gancho/8','vo',1.3,'entra',y=-44.1); a('gancho/8','pterra',1.3,'entra',y=-43); a('gancho/8','vo',pose='voar',cara='susto'); a('gancho/8','pterra',fluxo=1)
a('gancho/11','vo',pose='panico',cara='medo',suor=1); a('gancho/11','fogo',.3,forca=55); a('gancho/12','plava',fluxo=1); a('gancho/11','pterra',fluxo=0)
c(0,[.3,1.5,10.4],[0,.0,0],deriva=[0,-.5,-.35]); c('gancho/8',[0,1.1,9.2],[0,.5,0],segue='vo',dur=.45); c('gancho/12',[0,1.0,7.2],[0,.5,0],segue='vo',dur=.35,curva='sai')
tr('gancho/12',.5,.16); tx('gancho/13',.52,'MAGMA!',cor='#ff7a1a',tam=190,y=13)
# AGUA
z='agua'; a(z,'solo',prof=3.3,agua=-3.4); a(z,'vo',y=-3.25,pose='cavar',cara='esforco',suor=0); a(z,'pterra',y=-3.1,fluxo=.9); a(z,'plava',fluxo=0); a(z,'fogo',forca=0); a(z,'tatu',x=-2.2,y=-2.2)
for s in(-1,1): a(z+'/4',f'jato{s}',fluxo=1); a(z+'/10+.25',f'jato{s}',fluxo=0)
a(z+'/4','vo',cara='susto',pose='parada',olhar=-1); a(z+'/4','pterra',fluxo=0); a(z+'/6','vo',pose='panico',olhar=0); a(z+'/5','solo',2.0,'suave',agua=-.35); a(z+'/7','vo',1.5,'suave',y=-1.15); a(z+'/8','vo',pose='boiar',cara='triste')
c(z,[-.4,-.1,10.0],[0,-1.3,0],deriva=[.15,.25,-.25]); tr(z+'/4',.35,.07)
# TUBO
z='tubo'; a(z,'vo',.35,'sai',x=-1.95,y=0,z=-.5); a(z,'vo',pose='apontar',cara='malandra',olhar=.8); a(z+'/2','tubo',ver=1); a(z+'/2','tubo',.55,'entra',y=1.0); tr(z+'/4',.4,.2); a(z+'/2+.55','vo',pose='festa',cara='alegre',olhar=0)
a(z+'/2+.55','pagua',fluxo=.5,y=-.4); a(z+'/2+.9','pagua',fluxo=0); a(z+'/7','pagua',y=1.1,fluxo=1); a(z+'/7','quintal',.3,vento=.6); a(z+'/7','solo',1.5,'suave',agua=-3.3); a(z+'/12+.2','pagua',fluxo=0); a(z+'/12','quintal',.3,vento=0)
c(z,[.2,1.5,11.6],[0,.6,0],deriva=[0,.05,-.2]); c(z+'/7',[0,2.0,13.2],[0,1.5,0],dur=.3,curva='sai'); tx(z+'/4',1.0,'TCHUM!',cor='#8fe0ff',y=14,rot=5)
# CALOR
z='calor'; a(z,'tubo',ver=0); a(z,'solo',prof=8,agua=-99); a(z,'solo',1.5,'suave',prof=23); a(z,'vo',x=0,y=-8,z=-.75,pose='cavar',cara='esforco'); a(z,'vo',1.5,'suave',y=-23); a(z,'vo',2.5,suor=1); a(z,'pterra',y=-8,fluxo=1); a(z,'pterra',1.5,'suave',y=-22.8)
a(z,'medidor',ver=1,metros=-300,temp=27); a(z,'medidor',1.6,metros=-1000); a(z+'/7',"medidor",1.1,temp=42); a(z+'/7','fogo',1,y=-24.5,forca=14); a(z,'tatu',x=1.95,y=-24,ry=3.14); a(z+'/13','vo',pose='segurar',cara='susto'); a(z+'/13','pterra',fluxo=0); a(z+'/13','vo',.75,'suave',derrete=1); a(z+'/16','vo',cara='triste')
c(z,[.3,1.2,9.5],[0,.5,0],segue='vo'); c(z+'/7',[-.3,1.1,7.4],[0,.7,0],segue='vo',dur=1.1); c(z+'/13',[.25,1.0,5.2],[.05,.8,0],segue='vo',dur=.3,curva='sai')
# BROCA
z='broca'; a(z,'vo',x=-1.95,y=0,z=-.5,pose='apontar',cara='malandra',suor=0,derrete=0,olhar=.8); a(z,'fogo',forca=0); a(z,'tubo',ver=1,y=.6); a(z,'solo',prof=24); a(z,'broca',ver=1,y=8); a(z,'broca',5.4,'linear',giro=95); a(z+'/1','broca',.45,'entra',y=.4); a(z+'/1+.45','broca',.75,'entra',y=-23.4); tr(z+'/1+.3',.3,.12)
a(z,'pfaisca',y=-23.8,fluxo=0); a(z+'/6','pfaisca',fluxo=1); a(z+'/6','broca',treme=1); a(z+'/6','solo',4.0,'linear',prof=39.5); a(z+'/6','broca',4.0,'linear',y=-39); a(z+'/6','pfaisca',4.0,'linear',y=-39.4); a(z+'/6','pterra',4.0,'linear',y=-39); a(z+'/6','pterra',fluxo=1)
a(z,'medidor',ver=0); a(z+'/3','medidor',ver=1,metros=-1000,temp=42); a(z+'/6','medidor',4.0,'linear',metros=-1900,temp=380)
c(z,[.2,1.3,11],[0,.6,0]); c(z+'/1+.45',[0,1.6,8],[0,.2,0],segue='broca',dur=.35); c(z+'/6',[.7,.5,6.4],[0,-.1,0],segue='broca',dur=.3); a(z+'/3','tubo',ver=0)
# MAGMA
z='magma'; a(z+'/7','solo',.5,'entra',prof=46.2); a(z+'/7','broca',.75,'entra',y=-46.6); a(z+'/7','pfaisca',fluxo=0); a(z+'/7','pterra',fluxo=0); a(z+'/7','broca',treme=0); a(z+'/7+.5','plava',fluxo=1); a(z+'/11+.5','plava',fluxo=.3); a(z+'/3','fogo',2,y=-45,forca=50); a(z+'/10','broca',.6,quente=1); a(z+'/7','medidor',1.9,metros=-2100,temp=900)
c(z+'/3',[-.5,1.5,9],[0,-.6,0],segue='broca',dur=1); c(z+'/10',[0,-42.3,13.5],[0,-45,0],dur=.5,curva='sai'); tr(z+'/7+.5',.7,.2); tx(z+'/11',1.45,'MAGMA!',sub='900 °C',cor='#ff7a1a',tam=185,y=19)
# IDEIA
z='ideia'; a(z,'medidor',ver=0); a(z,'broca',ver=0); a(z,'tubo',ver=1,y=.55); a(z,'plava',fluxo=.35); a(z,'vo',x=-1.15,y=0,z=.35,pose='cintura',cara='malandra',olhar=.5); a(z+'/3','vo',pose='despejar',olhar=.8); a(z+'/7','vo',.5,vira=1); a(z+'/7+.25','desce',y=.75,x=-.1,fluxo=1); a(z+'/10','desce',.5,'entra',y=-42)
c(z,[-.9,1.5,5.4],[-.75,1.35,0],deriva=[.03,.0,-.2]); c(z+'/7',[-.1,1.9,7.6],[-.3,.9,0],dur=.4); c(z+'/9',[0,-42.5,11.5],[0,-44.6,0],dur=.75,curva='entra'); a(z+'/10','tatu',x=-2.2,y=-42.6,ry=0)
# ERUPCAO
z='erupcao'; a(z,'desce',fluxo=0); a(z,'pvapor',y=-45.6,fluxo=1); a(z+'/2','plava',fluxo=1); tr(z+'/1',2.6,.12); a(z+'/6','pvapor',.62,'entra',y=1.0); a(z+'/6','plava',fluxo=.3); a(z,'vo',pose='cintura',cara='susto',vira=0,x=-1.5,z=-.2); a(z+'/6+.5','vo',pose='voar',cara='medo'); a(z+'/6+.55','vo',.5,'sai',y=1.9,x=-1.85); a(z+'/6+.5','casa',pulo=1); a(z+'/6+.5','quintal',.2,vento=1.2)
c(z,[0,-43,10],[0,-44.5,0],deriva=[0,0,-.5]); c(z+'/6',[0,2.4,14],[0,2.0,0],dur=.62,curva='entra'); tr(z+'/9',1.1,.3); tx(z+'/9',.75,'FUUUSH!',cor='#ffffff',y=10,tam=165,rot=-5)
# TURBINA
z='turbina'; a(z,'vo',.55,'entra',y=0,x=-1.95,z=.1); a(z+'/1+.3','vo',pose='apontar',cara='malandra',olhar=.7); a(z,'pvapor',fluxo=.6); a(z,'casa',.5,pulo=0); a(z,'plava',fluxo=0)
a(z+'/2','turbina',ver=1,esc=.95); a(z+'/2','turbina',.62,'entra',y=1.85); a(z+'/2+.6','pvapor',fluxo=0); tr(z+'/2+.6',.4,.2); a(z+'/9','turbina',5,'entra',giro=46); a(z+'/10','turbina',.4,luz=1); a(z+'/9','pvapor',y=2.7,fluxo=.16); a(z,'ambiente',2.4,entardecer=1); a(z+'/10','ambiente',1.4,noite=1); a(z+'/10','quintal',.5,vento=.25)
a(z+'/16','casa',.12,luz=1); a(z+'/16','vo',pose='festa',cara='alegre',olhar=0); c(z,[0,2.2,12.6],[0,1.6,0],deriva=[0,0,-.3]); c(z+'/9',[.5,2.0,7.4],[.25,1.5,0],dur=.45); c(z+'/13',[-.3,2.2,12.2],[-.2,1.9,0],dur=.55)
# CIDADE
z='cidade'; a(z,'turbina',4.2,'linear',giro=115); a(z,'turbina',luz=1); a(z,'cidade',ver=1); a(z,'ambiente',entardecer=.35); a(z,'vo',pose='cintura',cara='orgulho')
for i in range(4): a(z,f'poste{i}',ver=1); a(z+f'/6+{.06*i:.2f}',f'poste{i}',.06,luz=1)
a(z+'/8','cidade',.6,luz=.4); a(z+'/11','cidade',.9,luz=1); a(z+'/13','vo',pose='festa',cara='alegre'); c(z,[-.9,1.5,5.6],[-1.3,1.3,0]); c(z+'/4',[0,5,16],[0,2.6,-6],dur=.5); c(z+'/7',[0,11,22],[0,3,-16],dur=.9); c(z+'/11',[0,27,31],[0,3,-34],dur=1.1); tx(z+'/12',1.05,'CIDADE INTEIRA',cor='#ffd23f',tam=116,y=11,rot=-2)
# CICLO
z='ciclo'; a(z,'cidade',ver=0)
for i in range(4): a(z,f'poste{i}',ver=0)
a(z,'turbina',3.8,'linear',giro=175); a(z,'cond',ver=1); a(z,'ida',ver=1); a(z,'volta',ver=1); a(z,'ida',.4,fluxo=1); a(z+'/3','cond',1.2,nivel=.72); a(z+'/6','volta',1.1,'linear',fluxo=1); a(z,'vo',x=2.1,y=0,z=.9,pose='cintura',cara='orgulho',olhar=-1); a(z,'pvapor',fluxo=0); a(z,'plava',fluxo=.3); a(z,'tatu',x=1.9,y=-1.9,ry=3.14)
a(z,'ambiente',entardecer=0); a(z,'ambiente',1.2,noite=0); c(z,[-1.0,2.0,7.6],[-.9,1.5,0]); c(z+'/3',[-1.6,1.3,5.4],[-1.5,1.05,0],dur=.5); c(z+'/7',[-.2,-.4,10.5],[-.2,-.9,0],dur=.7); c(z+'/10',[0,1.2,10],[0,.9,0],dur=.45); tx(z+'/10',.85,'R$ 0',sub='POR MÊS',cor='#6dff7a',tam=190,y=11); a(z+'/10','vo',pose='festa',cara='alegre',olhar=0)
# REAL
z='real'; a(z,'solo2',prof=2); a(z,'solo2',3.2,'linear',prof=13.6); a(z,'broca2',3.2,'linear',y=-13.2); a(z,'broca2',5,'linear',giro=70); a(z+'/8+.1','broca2',.5,'entra',y=-16.6); a(z+'/8+.1','solo2',.45,'entra',prof=16.6); a(z+'/8+.5','lava2',fluxo=1); a(z+'/11','vap2',fluxo=1)
c(z,[X+.8,3.2,15],[X,2.6,0],deriva=[-.2,0,-.5]); c(z+'/5',[X,.5,8.6],[X,.1,0],segue='broca2',sx=0,dur=.5); c(z+'/8+.1',[X,-13.5,11],[X,-15,0],dur=.45); c(z+'/10+.15',[X,4.5,18],[X,3.6,0],dur=.55); tr(z+'/8+.5',.6,.2); tx(z+'/4',1.5,'ISLÂNDIA',sub='2009 • POÇO IDDP-1',cor='#8fe0ff',tam=135,y=11); tx(z+'/11',.62,'REAL!',cor='#6dff7a',tam=190,y=12)
# LOOP: volta ao quadro 0
z='loop'; 
for i in('turbina','cond','ida','volta','tubo'): a(z,i,ver=0)
a(z,'ambiente',noite=0,entardecer=0); a(z,'casa',luz=0); a(z,'quintal',vento=0); a(z,'solo',prof=.0,agua=-99); a(z+'/3','solo',.5,'linear',prof=.7); a(z,'tatu',x=-2.1,y=-3.1,ry=0); a(z,'vo',x=0,y=0,z=-.75,pose='segurar',cara='malandra',olhar=0,suor=0); a(z+'/2','vo',pose='cavar',cara='esforco'); a(z+'/3','vo',.5,'linear',y=-.7); a(z+'/2+.3','pterra',y=-.6,fluxo=.9); a(z,'pterra',y=-.6)
c(z,[.3,1.7,9.0],[0,.5,0]); c(z+'/1',[.3,1.5,10.4],[0,0,0],dur=.9)
SONS=[]
def s(em,som,vol=.5,dur=None,tom=1): SONS.append(dict(em=em,som=som,vol=vol,dur=dur,tom=tom))
for t in (.2,.68,1.15,1.6): s(t,'pa',.5)
s('gancho/8+.1','queda',.5,1.2); s('gancho/12','lava',.8,.8); s('gancho/13','impacto',.7)
s('agua/4','agua',.5,2.2); s('agua/6','pop',.45); s('agua/8','bolha',.5,.9); s('tubo/2','assobio',.35,.5); s('tubo/4','metal',.8); s('tubo/7','jato',.55,1.5)
for k in range(6): s(f'calor+{.1+k*.48:.2f}','pa',.35)
s('calor/7','tique',.4); s('calor/13','chiado',.45,.9); s('calor/16','triste',.45); s('broca/1','assobio',.35,.5); s('broca/1+.4','impacto',.6); s('broca/6','broca',.42,4.0); s('magma/7','queda',.45,.7); s('magma/7+.5','lava',.8,1.4); s('magma/11','impacto',.8); s('magma/12','alerta',.3)
s('ideia','suspense',.45,2.6); s('ideia/7+.25','agua',.5,1.0); s('ideia/9','queda',.35,.7); s('erupcao','chiado',.7,1.2); s('erupcao/1','grave',.7,2.4); s('erupcao/6','sobe',.5,.7); s('erupcao/9','impacto',.9); s('erupcao/9','vapor',.7,1.6)
s('turbina/2','assobio',.35,.6); s('turbina/2+.6','metal',.8); s('turbina/9','motor',.4,3.2); s('turbina/16','ding',.55); s('cidade/6','ding',.4,None,1.12); s('cidade/9','ding',.45,None,1.26); s('cidade/13','ding',.55,None,1.5); s('cidade/4','sopro',.4,.6); s('cidade/11','sopro',.4,.8)
s('ciclo/3','bolha',.4,1.4); s('ciclo/7','agua',.25,1); s('ciclo/10','caixa',.55); s('real','vento',.35,2.6); s('real/5','sopro',.4,.5); s('real/5','broca',.3,1.4); s('real/8+.5','lava',.7,.9); s('real/11','impacto',.7); s('loop/2+.3','pa',.5)
Path(__file__).with_name('episodio.json').write_text(json.dumps(dict(sons=SONS,titulo='E se você cavasse até o MAGMA no quintal?',objetos=O,acoes=A,camera=K,textos=T,tremores=Q),ensure_ascii=False,indent=1),'utf8'); print(len(O),'objetos',len(A),'acoes',len(K),'cameras')
