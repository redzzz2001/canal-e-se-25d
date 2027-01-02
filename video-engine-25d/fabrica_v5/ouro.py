"""15 episodios de referencia (um por canal). Viram video e servem de modelo para os agentes."""
X=dict
def p(i,**k): return X(id=i,tipo='pessoa',**k)
def bi(i,e,**k): return X(id=i,tipo='bicho',especie=e,**k)
def pr(i,n,**k): return X(id=i,tipo='pronto',nome=n,**k)
def mo(i,*q): return X(id=i,tipo='montado',partes=[X(forma=f,tam=list(t),pos=list(o),cor=c,**(e[0] if e else {})) for f,t,o,c,*e in q])
def b(m,l,fala,pal='',texto='',**s): return X(momento=m,lugar=l,fala=fala,palavra=pal,texto=texto,slots=s)
ME=X(metal=True); BR=X(brilha=True)
voce=lambda **k: p('voce',**{**X(roupa='#ff8a2b',calca='#2f4a7a',cabelo='#3a2418',pele='#c68a5e',detalhe='#ffe27a',penteado='curto'),**k})
OURO={}
OURO['pt-BR-batalha']=X(gancho='EM QUEM VOCÊ|APOSTA?',titulo='LEÃO x TIGRE: quem vence de verdade? 🦁🐯',lutadores=['leao','tigre'],elenco=[bi('leao','leao',nome_tela='LEÃO'),bi('tigre','tigre',nome_tela='TIGRE')],loop='E aí, mudou de ideia?'.replace('?',':'),batidas=[
b('choque','arena','Leão ou tigre: em quem você apostaria a sua vida?','tigre',A='leao',B='tigre'),
b('ficha','arena','O tigre siberiano pode chegar a trezentos quilos.','trezentos',A='tigre',numero='300 KG',rotulo='peso'),
b('ficha','arena','O leão é mais leve, mas a juba protege o pescoço dele.','juba',A='leao',numero='JUBA',rotulo='escudo natural'),
b('golpe','arena','O leão começa melhor e acerta uma patada em cheio.','patada',A='leao',B='tigre',dano=25),
b('esquiva','arena','Ele tenta de novo, só que o tigre pula por cima.','pula',A='leao',B='tigre'),
b('golpe','arena','E devolve com as duas patas, porque tigre luta em pé.','patas',A='tigre',B='leao',dano=22),
b('furia','arena','Aí o leão perde a paciência.','paciência',A='leao'),
b('derrubado','arena','Ele derruba o tigre, e parece que acabou.','derruba',A='leao',B='tigre'),
b('furia','arena','Só que o tigre levanta. E agora ele tá com raiva.','levanta',A='tigre'),
b('golpe','arena','Ele mira na barriga, bem onde não tem juba.','barriga',A='tigre',B='leao',dano=34),
b('derrubado','arena','O leão cai, e não levanta mais.','cai',A='tigre',B='leao'),
b('vence','arena','Sozinho, o tigre vence. Mas leão nunca anda sozinho.','vence',A='tigre',B='leao',texto='TIGRE VENCE')])
tb=lambda i:mo(i,('caixa',[1.9,1,1.1],[0,.5,0],'#b9bec6'),('caixa',[.72,.68,.06],[-.43,.5,.55],'#262a33'),('caixa',[.72,.68,.06],[.43,.5,.55],'#262a33'),('caixa',[1.94,.1,1.14],[0,.98,0],'#8f96a1'),('caixa',[.06,.1,.02],[-.43,.3,.59],'#ffd23f',BR),('caixa',[.06,.1,.02],[.43,.3,.59],'#ffd23f',BR))
OURO['pt-BR-feito']=X(gancho='O MAR TÁ|ENTRANDO!',titulo='Como fazem um TÚNEL no fundo do mar? 🌊',extra=X(quintal='fundo_mar',solo='oceano'),elenco=[voce(chapeu='astronauta',roupa='#ff9a1f',calca='#3a4250',detalhe='#ffe27a'),p('peao',chapeu='obra',roupa='#ff7a1f',calca='#2f4a7a',pele='#b9744a'),tb('tunel'),tb('bloco'),tb('bloco2'),mo('pedras',('bola',[1,.8,.9],[0,.4,0],'#8a8290'),('bola',[.7,.6,.7],[.4,.3,.2],'#77707e'),('bola',[.6,.5,.6],[-.4,.28,.1],'#968e9c')),pr('carro','sedan_car'),bi('tubarao','tubarao')],loop='Agora imagina a cena:',batidas=[
b('enche','caverna','Você tá num túnel no fundo do mar, e ele acabou de furar.','furar',P='peao',liquido='agua'),
b('emboscada','fundo_mar','Então como é que alguém constrói um túnel aqui embaixo?','embaixo',P='voce',A='tubarao'),
b('monta','campo','O truque é não construir lá. Fazem em terra firme, em pedaços.','terra',O1='tunel',O2='bloco',O3='bloco2',P='peao'),
b('ficha','praia','Cada pedaço pesa milhares de toneladas. E mesmo assim, boia.','boia',A='tunel',numero='E ELE BOIA',rotulo='milhares de toneladas'),
b('cava','corte','Lá no fundo do mar, já tem uma vala esperando.','vala',P='voce'),
b('enterra','corte','Enchem os tanques de água, e o pedaço desce até encaixar.','desce',O='tunel',P='voce'),
b('choque','fundo_mar','Aí um pedaço encosta no outro, no escuro, lá embaixo.','encosta',A='tunel',B='bloco'),
b('prensa','fundo_mar','Agora a parte genial: o próprio mar espreme os dois até vedar.','espreme',O='tunel',resiste=True),
b('chuva','fundo_mar','Depois vem uma chuva de pedra por cima, pra nada sair do lugar.','pedra',O='pedras',P='tunel'),
b('revela','rua','E você passa de carro por baixo dos peixes, sem molhar o pneu.','carro',O='carro',P='peao')])
coco=mo('coco',('bola',[1,.36,1],[0,.18,0],'#6b4423'),('bola',[.74,.34,.74],[0,.44,0],'#7a4f2a'),('bola',[.46,.3,.46],[0,.68,0],'#6b4423'),('cone',[.24,.3,.24],[.03,.92,0],'#7a4f2a'),('bola',[.13,.15,.08],[-.13,.5,.36],'#ffffff'),('bola',[.13,.15,.08],[.13,.5,.36],'#ffffff'),('bola',[.06,.07,.05],[-.12,.5,.41],'#1a1010'),('bola',[.06,.07,.05],[.14,.5,.41],'#1a1010'))
fogao=mo('fogao',('caixa',[1.1,1,.9],[0,.5,0],'#eef1f5'),('caixa',[.8,.5,.05],[0,.42,.46],'#2b3038'),('caixa',[.7,.05,.06],[0,.74,.49],'#9aa3ad',ME),('cilindro',[.3,.05,.3],[-.27,1.03,0],'#22252b'),('cilindro',[.3,.05,.3],[.27,1.03,0],'#22252b'),('bola',[.09,.09,.06],[-.35,.87,.46],'#d8383f'),('bola',[.09,.09,.06],[0,.87,.46],'#d8383f'),('bola',[.09,.09,.06],[.35,.87,.46],'#d8383f'),('cilindro',[.44,.26,.44],[.27,1.18,0],'#c44536',ME),('caixa',[.3,.05,.06],[.6,1.24,0],'#22252b'))
tanque=mo('tanque',('cilindro',[1.3,.8,1.3],[0,.4,0],'#3f8f5a'),('meiabola',[1.3,.5,1.3],[0,.8,0],'#56b376'),('cilindro',[.16,.4,.16],[0,1.38,0],'#c9ced6',ME),('bola',[.26,.26,.26],[0,1.6,0],'#ff4d4d'),('caixa',[.5,.3,.05],[0,.42,.64],'#ffe27a'),('anel',[1.32,1.32,.1],[0,.42,0],'#2f6e45'))
OURO['pt-BR-negocios']=X(gancho='CONTA DE GÁS:|R$ 0',titulo='Cocô de vaca virou GÁS DE COZINHA 💩🔥',elenco=[p('voce',roupa='#4fb06a',calca='#3a5a8a',pele='#b9744a',cabelo='#e9e4ee',detalhe='#ffe3ec',penteado='bobes',oculos=True),bi('vaca','vaca'),coco,fogao,tanque,X(id='bicho',tipo='micro',nome='bacteria'),mo('couve',('cilindro',[.16,.5,.16],[0,.25,0],'#7fae5a'),('bola',[.8,.3,.6],[-.3,.55,0],'#3fa64a'),('bola',[.8,.3,.6],[.3,.6,.1],'#4cbb58'),('bola',[.6,.4,.6],[0,.8,0],'#5fcc6a'),('bola',[.4,.3,.4],[0,1,.05],'#8fe08a'))],loop='E ninguém acredita quando você fala:',batidas=[
b('queima','cozinha','Esse fogão funciona com cocô de vaca, e a conta de gás é zero.','cocô',A='fogao'),
b('chuva','campo','Uma vaca só faz dezenas de quilos disso por dia.','quilos',O='coco',P='vaca'),
b('cava','corte','Então você cava um buraco no quintal.','cava',P='voce'),
b('enterra','corte','Enterra um tanque bem fechado lá dentro.','tanque',O='tanque',P='voce'),
b('testa','campo','Joga o cocô com água, tampa e espera.','tampa',O1='coco',O2='tanque',reacao='fumaca'),
b('multiplica','corpo','Lá no escuro, as bactérias se multiplicam e comem tudo.','multiplicam',O='bicho'),
b('cresce','campo','Só que elas soltam gás, e o tanque vai inchando.','inchando',A='tanque',P='voce'),
b('explode','campo','Se você esquecer a válvula, já era.','já',O='tanque'),
b('funciona','campo','Com a válvula no lugar, o gás sai certinho pelo cano.','sai',O='tanque',P='voce',fx='fumaca'),
b('conta','cozinha','E aquele botijão caro cai pra zero.','zero',P='voce',de=120,ate=0,prefixo='R$',sufixo=''),
b('cresce','campo','O que sobra vira adubo, e a couve fica deste tamanho.','tamanho',A='couve',P='voce')])
iglu=pr('iglu','igloo')
OURO['pt-BR-abrigo']=X(gancho='FALTAM 10 HORAS|PRO SOL NASCER',titulo='Sozinho na neve, cercado por LOBOS 🐺❄️',extra=X(quintal='neve',solo='gelo'),elenco=[voce(roupa='#d8383f',calca='#26304a',chapeu='medico',detalhe='#ffd23f',barba=True),bi('lobo','lobo'),iglu,pr('fogueira','campfire'),mo('neve',('caixa',[1.1,.7,.9],[0,.35,0],'#eaf5fd'),('caixa',[1,.1,.8],[0,.74,0],'#ffffff'),('caixa',[.3,.2,.1],[-.2,.35,.46],'#cfe6f5'),('caixa',[.2,.15,.1],[.3,.5,.46],'#cfe6f5')),mo('neve2',('caixa',[1.1,.7,.9],[0,.35,0],'#dff0fb'),('caixa',[1,.1,.8],[0,.74,0],'#ffffff'),('caixa',[.3,.2,.1],[.2,.35,.46],'#c5e0f2'),('caixa',[.2,.15,.1],[-.3,.5,.46],'#c5e0f2')),mo('neve3',('caixa',[1.1,.7,.9],[0,.35,0],'#f4faff'),('caixa',[1,.1,.8],[0,.74,0],'#ffffff'),('caixa',[.3,.2,.1],[0,.35,.46],'#d5e9f6'),('caixa',[.2,.15,.1],[.35,.5,.46],'#d5e9f6')),pr('resgate','helicopter')],loop='Você respira aliviado. Até perceber que:',batidas=[
b('foge','neve','Tem um lobo atrás de você, e faltam dez horas pro sol nascer.','lobo',P='voce',A='lobo'),
b('congela','neve','Faz trinta graus negativos. Se parar, você congela.','congela',A='voce',texto='-30 °C'),
b('cava','corte','Então você cava direto na neve.','cava',P='voce'),
b('monta','neve','Empilha os blocos e fecha o vento do lado de fora.','blocos',O1='neve',O2='neve2',O3='neve3',P='voce'),
b('ficha','neve','A neve segura o calor do corpo. Dentro, fica perto de zero.','zero',A='iglu',numero='0 °C',rotulo='lá dentro'),
b('emboscada','neve','Só que o lobo sentiu o seu cheiro.','cheiro',P='voce',A='lobo'),
b('quebra','neve','Ele pula no teto, e o abrigo começa a ceder.','ceder',O='iglu',P='voce'),
b('queima','neve','Você acende o fogo, e ele recua.','fogo',A='fogueira'),
b('multiplica','neve','Mas ele não foi embora. Foi chamar a alcateia.','alcateia',O='lobo'),
b('tempo','neve','Você segura esse fogo vivo até o sol nascer.','sol',P='voce',texto='6 HORAS DEPOIS'),
b('revela','neve','E aí escuta o barulho: é o resgate.','resgate',O='resgate',P='voce')])
sub=mo('sub',('bola',[3,1,1],[0,.5,0],'#3d4f66'),('caixa',[.6,.5,.42],[.1,1.1,0],'#33445a'),('cilindro',[.07,.5,.07],[.15,1.5,0],'#8f9bab',ME),('caixa',[.25,.06,.1],[.25,1.74,0],'#8f9bab',ME),('bola',[.2,.2,.1],[.95,.58,.42],'#ffe27a',BR),('bola',[.2,.2,.1],[.45,.56,.49],'#ffe27a',BR),('bola',[.2,.2,.1],[-.05,.56,.5],'#ffe27a',BR),('caixa',[.12,.9,.1],[-1.4,.5,0],'#d8a23a',ME),('caixa',[.12,.1,.9],[-1.4,.5,0],'#d8a23a',ME),('caixa',[.4,.05,1.2],[.1,1.1,0],'#33445a'))
OURO['pt-BR-maquinas']=X(gancho='POR QUE ELE|NÃO É ESMAGADO?',titulo='Como um SUBMARINO não é esmagado? 🌊',extra=X(solo='oceano'),elenco=[voce(roupa='#2f4a7a',calca='#1d2b45',chapeu='bone',detalhe='#ffffff'),sub,pr('carro','sedan_car'),pr('geladeira','fridge')],loop='E lembra: a cada segundo lá embaixo,'.replace('baixo,','baixo:'),batidas=[
b('prensa','fundo_mar','O mar tá tentando esmagar esse submarino. Se ele falhar, vira latinha.','latinha',O='sub',resiste=False),
b('compara','praia','E olha que ele pode ser maior que um campo de futebol.','maior',A='carro',B='sub'),
b('enche','laboratorio','Pra afundar, ele abre os tanques e deixa o mar entrar.','entrar',P='voce',liquido='agua'),
b('desce','subsolo','Com o peso da água, ele desce centenas de metros.','desce',P='sub',de=0,ate=300,calor=4),
b('prensa','fundo_mar','O mar aperta por todo lado, só que o casco é redondo.','redondo',O='sub',resiste=True),
b('ficha','fundo_mar','E redondo divide a força. É o segredo do ovo.','segredo',A='sub',numero='REDONDO',rotulo='divide a pressão'),
b('explode','fundo_mar','Uma trinca nesse casco, e acabou em menos de um segundo.','acabou',O='sub'),
b('funciona','fundo_mar','Pra subir, ar comprimido empurra a água pra fora.','empurra',O='sub',P='voce',fx='agua'),
b('conta','laboratorio','Com motor nuclear, ele fica meses lá embaixo.','meses',P='voce',de=0,ate=90,prefixo='',sufixo='dias'),
b('quebra','cozinha','Sabe o que acaba primeiro? Não é o combustível. É a comida.','comida',O='geladeira',P='voce')])
OURO['pt-BR-animal']=X(gancho='VOCÊ COM A FORÇA|DE UMA FORMIGA',titulo='Se você tivesse a força de uma FORMIGA 🐜💪',elenco=[voce(roupa='#3f7fd6'),bi('formiga','formiga'),bi('gorila','gorila'),pr('carro','sedan_car'),bi('aranha','aranha'),mo('ninho',('cone',[1.5,1,1.3],[0,.5,0],'#a8693a'),('bola',[.3,.25,.1],[0,.3,.5],'#2b1a12'),('bola',[.2,.18,.1],[.35,.5,.3],'#2b1a12'),('bola',[.2,.18,.1],[-.33,.45,.33],'#2b1a12'),('bola',[.3,.2,.3],[0,1,0],'#b87a48'))],loop='Agora imagina se fosse você:',batidas=[
b('arremesso','rua','Com a força de uma formiga, você jogaria um carro longe.','jogaria',A='voce',O='carro',B='gorila'),
b('ficha','floresta','Algumas carregam mais de vinte vezes o próprio peso.','vinte',A='formiga',numero='20X',rotulo='o próprio peso'),
b('conta','rua','Em você, isso dá mais de uma tonelada nas costas.','tonelada',P='voce',de=70,ate=1400,prefixo='',sufixo='kg'),
b('encolhe','floresta','O segredo é ser pequeno: quanto menor, mais forte pro próprio peso.','pequeno',A='voce',P='formiga'),
b('cresce','rua','E se a formiga crescesse até ficar maior que você?','crescesse',A='formiga',P='voce'),
b('derrubado','rua','Ela desabava, porque as pernas não iam aguentar.','desabava',A='voce',B='formiga'),
b('emboscada','floresta','No mundo real, o problema dela é outro: isto aqui.','isto',P='formiga',A='aranha'),
b('foge','floresta','Sozinha, ela só consegue correr.','correr',P='formiga',A='aranha'),
b('multiplica','floresta','Mas formiga quase nunca tá sozinha.','nunca',O='formiga'),
b('golpe','floresta','Juntas, elas derrubam bicho muito maior.','derrubam',A='formiga',B='aranha'),
b('vence','floresta','Quilo por quilo, ela humilha até o gorila.','humilha',A='formiga',B='gorila',texto='CAMPEÃ')])
nota=mo('grana',('caixa',[1.2,.5,.7],[0,.25,0],'#3fae5a'),('caixa',[1.24,.16,.3],[0,.3,.22],'#f4f1da'),('caixa',[1.1,.45,.64],[.06,.7,0],'#4cc46a'),('caixa',[1.14,.14,.28],[.06,.72,.2],'#f4f1da'),('cilindro',[.3,.03,.3],[0,.96,0],'#d9f2c9'))
OURO['pt-BR']=X(gancho='E SE CADA ESPIRRO|VALESSE R$ 1.000?',titulo='E se cada ESPIRRO valesse 1.000 reais? 🤧💸',elenco=[voce(),nota,pr('caminhao','dump_truck'),pr('carrao','sedan_car',cor='#ffc400'),X(id='gripe',tipo='micro',nome='virus'),p('vizinho',roupa='#9a5fd0',calca='#3a2a4a',penteado='crespo',pele='#8a5a3a'),p('medico',roupa='#f4f8fb',traje='jaleco',calca='#9fc9d6',penteado='careca',oculos=True,pele='#e2b08a')],loop='Aí você espirra de novo e pensa:',batidas=[
b('chuva','rua','E se cada espirro seu valesse mil reais?','espirro',O='grana',P='voce',bom=True),
b('conta','quarto','Dez espirros, dez mil reais. E você nem levantou da cama.','dez',P='voce',de=0,ate=10000,prefixo='R$',sufixo=''),
b('cai_do_ceu','rua','Então você compra um caminhão inteiro de pimenta.','caminhão',O='caminhao',P='voce'),
b('conta','rua','Em uma semana, você tá milionário.','milionário',P='voce',de=10000,ate=1000000,prefixo='R$',sufixo=''),
b('revela','rua','Compra o carro dos sonhos e espirra lá dentro.','carro',O='carrao',P='voce'),
b('explode','rua','Só que agora o espirro tá forte demais.','forte',O='carrao'),
b('multiplica','corpo','E o vírus começa a se multiplicar.','multiplicar',O='gripe'),
b('foge','rua','O bairro inteiro corre atrás de você pra pegar a sua gripe.','corre',P='voce',A='vizinho'),
b('expulsa','hospital','O médico oferece a cura. Você dispensa o médico.','dispensa',A='voce',B='medico',texto='TÔ FORA'),
b('conta','cozinha','Mas com todo mundo rico, um pão passa a custar um milhão.','pão',P='vizinho',de=1,ate=1000000,prefixo='R$',sufixo=''),
b('humilha','rua','E a sua montanha de dinheiro não compra nem um café.','nem',P='voce',A='vizinho'),
b('tempo','quarto','Um mês depois, a gripe passa e a grana acaba.','passa',P='voce',texto='CUROU')])
OURO['pt-BR-espaco']=X(gancho='VOCÊ TEM|1 SEGUNDO',titulo='A Terra PAROU de girar. E agora? 🌍🛑',elenco=[voce(roupa='#3fae8a'),X(id='terra',tipo='astro',nome='terra'),X(id='sol',tipo='astro',nome='sol'),pr('carro','sedan_car'),mo('casa',('caixa',[1.4,1,1.1],[0,.5,0],'#f2c48a'),('cone',[2,.7,1.9],[0,1.34,0],'#c4512f'),('caixa',[.32,.6,.06],[.3,.3,.57],'#6b3f22'),('caixa',[.36,.34,.06],[-.32,.58,.57],'#9fd8ff'),('caixa',[.2,.5,.2],[.45,1.5,0],'#a8563a')),mo('ilha',('bola',[2.2,.7,1.4],[0,.3,0],'#c9a45f'),('bola',[1.4,.6,1],[.1,.6,0],'#5fae4a'),('cone',[.8,.9,.7],[.1,1.1,0],'#7a7f88'),('cone',[.34,.34,.34],[.1,1.42,0],'#ffffff'),('bola',[.8,.4,.7],[-.7,.55,.1],'#4f9a3f'))],loop='E não adianta se segurar, porque:',batidas=[
b('voa_tudo','rua','Se a Terra parar agora, você sai voando a mil e seiscentos por hora.','voando',P='voce',O='carro'),
b('planeta','espaco','Porque o chão tá correndo nessa velocidade, e você vai junto.','correndo',A='terra',texto='1.600 KM/H'),
b('quebra','rua','O planeta freou. A sua casa não.','freou',O='casa',P='voce'),
b('chuva','rua','Carro vira projétil.','Carro',O='carro',P='voce'),
b('enche','praia','O mar também não parou, e engole a costa inteira.','engole',P='voce',liquido='agua'),
b('apagao','rua','Metade do mundo fica no escuro. Por seis meses.','escuro',P='voce'),
b('congela','neve','Desse lado, tudo vira gelo.','gelo',A='voce'),
b('queima','deserto','Do outro, o Sol não se põe, e a terra torra.','torra',A='casa'),
b('cresce','praia','Aí a água escorre pros polos, e surge um continente novo.','surge',A='ilha',P='voce'),
b('tempo','campo','Quem sobrou mora na faixa onde é sempre fim de tarde.','sobrou',P='voce',texto='1 ANO DEPOIS')])
cig=mo('cigarro',('cilindro',[.3,1.1,.3],[0,1,0],'#f6f3ec'),('cilindro',[.31,.42,.31],[0,.25,0],'#e09a4a'),('cilindro',[.3,.12,.3],[0,1.6,0],'#6b6b70'),('cilindro',[.26,.07,.26],[0,1.69,0],'#ff5a1f',BR),('bola',[.14,.16,.08],[-.08,1.15,.13],'#ffffff'),('bola',[.14,.16,.08],[.08,1.15,.13],'#ffffff'),('bola',[.06,.08,.05],[-.07,1.14,.18],'#111111'),('bola',[.06,.08,.05],[.09,1.14,.18],'#111111'),('caixa',[.16,.04,.04],[0,.95,.15],'#7a1f1f'))
OURO['pt-BR-corpo']=X(gancho='DÁ PRA SALVAR|ESSE PULMÃO?',titulo='O que acontece quando você PARA de fumar 🚭',elenco=[voce(roupa='#4fa8d8'),cig,X(id='sangue',tipo='micro',nome='globulo_vermelho'),X(id='veneno',tipo='micro',nome='virus',cor='#6b6b70')],loop='Então, se alguém te perguntar:',batidas=[
b('raiox','laboratorio','Dá pra salvar um pulmão assim, preto de cigarro?','assim',orgao='pulmoes',efeito='escurece',rotulo='anos de cigarro'),
b('quebra','sala','Dá. E começa minutos depois de você apagar o último.','apagar',O='cigarro',P='voce'),
b('raiox','laboratorio','Em vinte minutos, o coração já começa a desacelerar.','coração',orgao='coracao',efeito='brilha',rotulo='20 minutos'),
b('dentro','corpo','Em horas, o sangue vai expulsando o monóxido de carbono.','expulsando',A='sangue',B='veneno'),
b('furia','sala','Só que aí vem a pior parte: a vontade.','vontade',A='voce'),
b('pensa','quarto','Você enxerga cigarro em todo canto.','cigarro',P='voce',A='cigarro'),
b('foge','rua','Os primeiros dias são os mais difíceis.','difíceis',P='voce',A='cigarro'),
b('raiox','laboratorio','Mas aguenta: em poucos meses, o fôlego volta.','volta',orgao='pulmoes',efeito='brilha',rotulo='alguns meses'),
b('conta','sala','O bolso agradece: são milhares de reais por ano.','milhares',P='voce',de=0,ate=3600,prefixo='R$',sufixo=''),
b('tempo','campo','E passa um ano inteiro.','ano',P='voce',texto='1 ANO'),
b('raiox','laboratorio','O risco de doença no coração caiu quase pela metade.','metade',orgao='coracao',efeito='brilha',rotulo='metade do risco'),
b('vence','campo','Quem mandava em você era ele. Agora é você.','Agora',A='voce',B='cigarro',texto='LIVRE!')])
fant=mo('vulto',('meiabola',[1,.6,.8],[0,1.2,0],'#2a2440'),('cilindro',[1,.8,.8],[0,.8,0],'#2a2440'),('cone',[.34,.4,.4],[-.33,.26,0],'#2a2440',X(inclina=180)),('cone',[.34,.4,.4],[0,.22,0],'#2a2440',X(inclina=180)),('cone',[.34,.4,.4],[.33,.26,0],'#2a2440',X(inclina=180)),('bola',[.2,.26,.1],[-.2,1.15,.4],'#ff4a4a',BR),('bola',[.2,.26,.1],[.2,1.15,.4],'#ff4a4a',BR))
cafe=mo('cafe',('cilindro',[.8,.8,.8],[0,.45,0],'#f4f1ea'),('cilindro',[.7,.04,.7],[0,.86,0],'#4a2a18'),('anel',[.42,.42,.12],[.5,.48,0],'#f4f1ea'),('cilindro',[1.1,.06,1.1],[0,.03,0],'#dcd6c8'),('caixa',[.3,.2,.04],[0,.45,.4],'#c4512f'))
OURO['pt-BR-real']=X(gancho='QUEM TE EMPURRA|QUANDO VOCÊ DORME?',titulo='Por que você CAI quando tá quase dormindo? 😴',elenco=[voce(roupa='#7a5fd0',calca='#4a3a8a',cabelo='#2a1a30'),fant,X(id='neuronio',tipo='micro',nome='neuronio'),X(id='sinal',tipo='micro',nome='neuronio',cor='#7fe0ff'),bi('macaco','macaco'),cafe],loop='Hoje à noite, quando você cair, lembra:',batidas=[
b('desce','subsolo','Quem te empurra nesse buraco toda vez que você tá quase dormindo?','empurra',P='voce',de=0,ate=100,calor=20),
b('raiox','laboratorio','Seu corpo inteiro dá um tranco, e você acorda assustado.','tranco',orgao='musculos',efeito='acelera',rotulo='tranco!'),
b('pensa','quarto','Não foi espírito. Foi alguém bem mais perto.','espírito',P='voce',A='vulto'),
b('raiox','laboratorio','Foi o seu cérebro, desligando os músculos pra você dormir.','cérebro',orgao='cerebro',efeito='escurece',rotulo='desligando...'),
b('dentro','cerebro','Só que às vezes os sinais se trombam no caminho.','trombam',A='neuronio',B='sinal'),
b('transforma','floresta','Uma teoria diz que é herança de quando a gente dormia em árvore.','herança',A='voce',B='macaco'),
b('cai_do_ceu','floresta','Quem se assustava a tempo não virava comida no chão.','chão',O='macaco',P='voce'),
b('multiplica','cozinha','Café demais, estresse e pouco sono pioram tudo.','Café',O='cafe'),
b('tempo','quarto','E quase todo mundo sente isso pelo menos uma vez na vida.','mundo',P='voce',texto='É NORMAL'),
b('emboscada','quarto','Estranho mesmo é quando a mente acorda, e o corpo não.','corpo',P='voce',A='vulto')])
lavab=mo('lava',('bola',[2,.9,1.3],[0,.4,0],'#ff5a14',BR),('bola',[1.2,.8,1],[-.5,.6,.1],'#ff8a1f',BR),('bola',[.9,.6,.8],[.6,.5,.2],'#ffb02e',BR),('bola',[.5,.24,.4],[.1,.85,.35],'#3a2420'),('bola',[.5,.2,.4],[-.7,.95,.2],'#3a2420'),('bola',[.4,.18,.3],[.75,.75,.3],'#3a2420'))
OURO['pt-BR-experimento']=X(gancho='VOCÊ NÃO AFUNDA.|É PIOR.',titulo='Você NÃO afunda na lava. É pior 🌋',elenco=[voce(roupa='#c9d2dc',calca='#8a96a6',traje='jaleco',oculos=True),lavab,mo('pedra',('bola',[1,.8,.9],[0,.4,0],'#5a4a48'),('bola',[.7,.6,.7],[.35,.3,.2],'#4a3c3a'),('caixa',[.5,.04,.04],[0,.5,.45],'#ff6a1f',BR),('caixa',[.3,.04,.04],[.3,.3,.52],'#ff6a1f',BR)),mo('tenis',('bola',[1.2,.5,.5],[0,.25,0],'#e8433a'),('caixa',[1.25,.14,.52],[0,.07,0],'#ffffff'),('bola',[.55,.6,.46],[-.3,.5,0],'#e8433a'),('caixa',[.3,.05,.3],[.1,.5,0],'#ffffff'),('caixa',[.3,.05,.3],[.25,.43,0],'#ffffff')),pr('gelo','iceberg'),mo('saco',('bola',[1,1,.9],[0,.48,0],'#23262e'),('cone',[.4,.4,.4],[0,1.1,0],'#23262e'),('anel',[.24,.24,.12],[0,.98,0],'#e0383f'),('bola',[.3,.2,.1],[.2,.6,.42],'#3a3f4a'))],loop='Mas se você tropeçar:',batidas=[
b('enche','vulcao','Você caiu na lava e não afundou. Isso é uma péssima notícia.','lava',P='voce',liquido='lava'),
b('ficha','vulcao','Lava é pedra derretida, bem mais pesada que você.','pedra',A='pedra',numero='PEDRA',rotulo='derretida'),
b('conta','vulcao','Seu corpo boia nela. Só que ela tá a mil graus.','mil',P='voce',de=25,ate=1000,prefixo='',sufixo='°C'),
b('queima','vulcao','Seu tênis pega fogo antes mesmo de encostar.','fogo',A='tenis'),
b('testa','vulcao','E se você jogar gelo? Vira uma bomba de vapor.','vapor',O1='gelo',O2='lava',reacao='fumaca'),
b('cai_do_ceu','vulcao','Em dois mil e dois, jogaram um saco de lixo num vulcão da Etiópia.','jogaram',O='saco',P='voce'),
b('explode','vulcao','O saco rasgou a casca, e a lava começou a jorrar.','jorrar',O='lava'),
b('foge','vulcao','A boa notícia: quase sempre, lava é mais lenta que você.','lenta',P='voce',A='lava'),
b('sobe','vulcao','Então não para pra filmar: sobe pro lugar mais alto.','sobe',P='voce',A='lava')])
barril=mo('barril',('cilindro',[.8,1.1,.8],[0,.55,0],'#8a5a33'),('anel',[.84,.84,.1],[0,.25,0],'#3a3a40'),('anel',[.84,.84,.1],[0,.85,0],'#3a3a40'),('bola',[.14,.14,.1],[0,.55,.4],'#3a2418'),('cilindro',[.7,.04,.7],[0,1.11,0],'#6b4426'),('bola',[.9,.5,.9],[0,.55,0],'#96633a'))
navio=mo('navio',('caixa',[2.6,.6,.8],[0,.3,0],'#4a3324'),('caixa',[.5,.4,.7],[1.35,.5,0],'#553b2a',X(inclina=25)),('caixa',[.6,.4,.78],[-1.1,.75,0],'#553b2a'),('cilindro',[.09,2.3,.09],[-.5,1.6,0],'#3a281c'),('cilindro',[.09,2.3,.09],[.6,1.6,0],'#3a281c'),('caixa',[.9,.7,.05],[-.5,2.2,.08],'#d9d2bf'),('caixa',[1,.7,.05],[-.5,1.4,.08],'#cfc7b2'),('caixa',[.9,.7,.05],[.6,2.2,.08],'#d9d2bf'),('caixa',[1,.7,.05],[.6,1.4,.08],'#cfc7b2'),('caixa',[.18,.16,.05],[-1.1,.8,.42],'#ffcf6a',BR))
bote=mo('bote',('caixa',[1.7,.35,.8],[0,.2,0],'#8a5a33'),('caixa',[.3,.3,.7],[.9,.32,0],'#96633a',X(inclina=30)),('caixa',[.3,.3,.7],[-.9,.32,0],'#96633a',X(inclina=-30)),('caixa',[.15,.06,.82],[.3,.42,0],'#5a3a20'),('caixa',[.15,.06,.82],[-.3,.42,0],'#5a3a20'))
OURO['pt-BR-misterios']=X(gancho='CADÊ AS|10 PESSOAS?',titulo='O navio que navegava SOZINHO 🚢👻',elenco=[p('marujo',roupa='#2f4a6a',calca='#22304a',cabelo='#5a3a20',barba=True,chapeu='bone',detalhe='#e8e2d2',pele='#d9a07a'),p('capitao',roupa='#22283a',calca='#1a1f2c',detalhe='#ffd23f',barba=True,cabelo='#8a8a90',traje='terno',pele='#e2b08a'),navio,bote,barril,pr('bau','treasure_chest'),fant],loop='Até hoje, ninguém conseguiu explicar:',batidas=[
b('revela','praia','Esse navio navegava sozinho. A comida tava lá. As pessoas, não.','navio',O='navio',P='marujo'),
b('tempo','praia','Era mil oitocentos e setenta e dois, no meio do Atlântico.','oitocentos',P='marujo',texto='1872'),
b('emboscada','masmorra','Os marinheiros subiram a bordo, e o silêncio era total.','silêncio',P='marujo',A='vulto'),
b('revela','masmorra','As coisas da tripulação estavam todas lá.','todas',O='bau',P='marujo'),
b('conta','masmorra','Tinha comida pra seis meses. E dez pessoas sumidas.','dez',P='marujo',de=0,ate=10,prefixo='',sufixo='sumidos'),
b('ficha','praia','Só faltava uma coisa: o bote.','bote',A='bote',numero='SUMIU',rotulo='o bote salva-vidas'),
b('multiplica','masmorra','No porão, mil e setecentos barris de álcool.','barris',O='barril'),
b('explode','masmorra','Uma teoria: o capitão achou que tudo ia explodir.','explodir',O='barril'),
b('foge','praia','Mandou todo mundo pro bote, só até passar o perigo.','bote',P='capitao',A='bote'),
b('enche','praia','Mas o navio foi embora, e o mar ficou com eles.','mar',P='capitao',liquido='agua'),
b('apagao','rua','Nunca acharam ninguém. Nem o bote.','Nunca',P='marujo')])
OURO['pt-BR-historia']=X(gancho='SOBREVIVA|AO COLISEU',titulo='Você acordou GLADIADOR em Roma 🏛️⚔️',elenco=[voce(roupa='#a8432f',calca='#6b4426',detalhe='#d9a63a',chapeu='elmo'),bi('leao','leao'),p('mestre',roupa='#f2ead8',calca='#d9cdb0',detalhe='#8a2f5a',penteado='careca',pele='#d9a07a'),p('rival',roupa='#3a4a6a',calca='#2a3448',chapeu='chifres',barba=True,detalhe='#c9ced6'),mo('espada',('caixa',[.22,1.5,.1],[0,1.2,0],'#b9793f'),('cone',[.22,.3,.1],[0,2.1,0],'#b9793f'),('caixa',[.8,.14,.18],[0,.42,0],'#8a5630'),('cilindro',[.14,.4,.14],[0,.18,0],'#6b4020'),('bola',[.24,.24,.24],[0,0,0],'#8a5630')),mo('frasco',('bola',[.8,.8,.8],[0,.4,0],'#e8d27a'),('cilindro',[.26,.4,.26],[0,.9,0],'#cfe6ea'),('cilindro',[.32,.14,.32],[0,1.14,0],'#8a5a33'),('caixa',[.4,.24,.04],[0,.4,.4],'#f4f1ea'))],loop='Parece sonho, até você perceber que:',batidas=[
b('emboscada','arena','Você acordou em Roma, e esse leão não come há três dias.','leão',P='voce',A='leao'),
b('humilha','arena','Cinquenta mil pessoas tão gritando. Nenhuma por você.','Nenhuma',P='voce',A='mestre'),
b('foge','arena','Você corre, mas a arena não tem saída.','corre',P='voce',A='leao'),
b('golpe','arena','Ele acerta você em cheio.','acerta',A='leao',B='voce'),
b('fala','masmorra','Seu dono fica furioso, porque gladiador custa caro.','caro',A='mestre',B='voce',balao='Você custou uma fortuna!'),
b('choque','arena','No dia seguinte, soltam outro homem contra você.','contra',A='voce',B='rival'),
b('derrubado','arena','Você derruba ele, e a luta para. Sim, tinha juiz.','derruba',A='voce',B='rival'),
b('enche','arena','Contam que até enchiam a arena de água pra batalha de navio.','água',P='rival',liquido='agua'),
b('revela','arena','E quem vencia muito ganhava isto: uma espada de madeira.','madeira',O='espada',P='voce'),
b('vence','arena','Ela valia mais que ouro. Valia a liberdade.','liberdade',A='voce',B='rival',texto='LIVRE!'),
b('revela','rua','E tinha fã que comprava até suor de gladiador em frasco.','suor',O='frasco',P='mestre')])
panela=mo('panela',('cilindro',[1.2,.55,1.2],[0,.3,0],'#3a3f4a',ME),('cilindro',[1.08,.04,1.08],[0,.56,0],'#e8a02e'),('caixa',[1,.12,.16],[1,.45,0],'#22252b'),('bola',[.2,.2,.2],[-.2,.58,.1],'#ffd23f'),('bola',[.14,.14,.14],[.2,.58,-.1],'#ffd23f'),('anel',[1.24,1.24,.08],[0,.56,0],'#5a6270',ME))
OURO['pt-BR-sobreviver']=X(gancho='VOCÊ TEM|3 SEGUNDOS',titulo='Panela pegando FOGO: o erro que queima a casa 🔥',elenco=[voce(roupa='#ffd23f',calca='#3a4a6a',detalhe='#ffffff',cabelo='#4a2a18',penteado='longo'),panela,mo('copo',('cilindro',[.6,.9,.6],[0,.45,0],'#bfe6ff'),('cilindro',[.52,.6,.52],[0,.36,0],'#3fa8f0'),('bola',[.3,.3,.3],[.1,.95,0],'#4cc4ff'),('bola',[.2,.2,.2],[-.15,1.05,0],'#8fe0ff')),mo('tampa',('meiabola',[1.3,.35,1.3],[0,.1,0],'#c9d2dc',ME),('cilindro',[1.34,.08,1.34],[0,.08,0],'#9aa5b3',ME),('cilindro',[.12,.16,.12],[0,.5,0],'#22252b'),('bola',[.26,.18,.26],[0,.62,0],'#22252b')),mo('fogo',('cone',[1,1.5,.9],[0,.75,0],'#ff6a1f',BR),('cone',[.6,1,.6],[-.4,.5,.2],'#ff8a1f',BR),('cone',[.6,1,.6],[.4,.5,.2],'#ff8a1f',BR),('cone',[.5,.9,.5],[0,.45,.35],'#ffd23f',BR),('bola',[.14,.18,.08],[-.15,.55,.56],'#2a1010'),('bola',[.14,.18,.08],[.15,.55,.56],'#2a1010')),pr('bombeiro','fire_truck')],loop='Guarda isso, porque um dia:',batidas=[
b('queima','cozinha','Sua panela pegou fogo. Erra agora, e você perde a casa.','fogo',A='panela'),
b('testa','cozinha','Se você jogar água, acontece isto.','isto',O1='copo',O2='panela',reacao='fogo'),
b('explode','cozinha','A água vira vapor na hora e espalha o óleo em chamas.','vapor',O='panela'),
b('foge','sala','E nada de correr com a panela na mão.','correr',P='voce',A='fogo'),
b('ficha','cozinha','Primeiro: desliga o gás.','desliga',A='voce',numero='1. DESLIGA',rotulo='o gás'),
b('testa','cozinha','Segundo: cobre com uma tampa de metal.','tampa',O1='tampa',O2='panela',reacao='fumaca'),
b('encolhe','cozinha','Sem ar, o fogo vai morrendo sozinho.','morrendo',A='fogo',P='voce'),
b('tempo','cozinha','E não destampa. Espera esfriar tudo.','destampa',P='voce',texto='ESPERA!'),
b('queima','cozinha','Se abrir quente, ó: ele volta.','volta',A='panela'),
b('cresce','cozinha','Subiu pra parede? Aí esquece a cozinha.','parede',A='fogo',P='voce'),
b('revela','rua','Sai, fecha a porta e liga um, nove, três.','liga',O='bombeiro',P='voce',texto='LIGUE 193')])
note=mo('note',('caixa',[1.5,.1,1],[0,.05,.1],'#9aa5b3',ME),('caixa',[1.5,1,.08],[0,.6,-.4],'#3a4250'),('caixa',[1.34,.84,.04],[0,.6,-.34],'#4cc4ff',BR),('caixa',[.8,.08,.03],[-.2,.8,-.31],'#ffffff'),('caixa',[.6,.08,.03],[-.3,.62,-.31],'#ffffff'),('caixa',[.9,.08,.03],[-.15,.44,-.31],'#6dff7a',BR),('caixa',[1.2,.02,.5],[0,.11,.15],'#2b3038'))
doc=mo('doc',('caixa',[1,1.35,.05],[0,.68,0],'#fbfaf5'),('caixa',[.7,.07,.03],[0,1.15,.04],'#2b3550'),('caixa',[.75,.05,.03],[0,.95,.04],'#9aa0ab'),('caixa',[.75,.05,.03],[0,.82,.04],'#9aa0ab'),('caixa',[.75,.05,.03],[0,.69,.04],'#9aa0ab'),('bola',[.26,.26,.05],[.25,.3,.05],'#e0383f'),('caixa',[.4,.04,.03],[-.2,.28,.04],'#3f7fd6'))
OURO['pt-BR-reddit']=X(gancho='ELE NÃO SABIA|O QUE EU TINHA',titulo='Meu chefe roubou meu projeto. Olha no que deu 😳',elenco=[p('eu',roupa='#ff7aa8',calca='#3a3f6a',cabelo='#3a1f14',penteado='longo',pele='#d9a07a',detalhe='#ffffff',oculos=True),p('chefe',roupa='#2b3550',calca='#1d2436',traje='terno',detalhe='#d8383f',penteado='careca',barba=True,cabelo='#4a3a30',pele='#e2b08a'),p('dono',roupa='#5a4a8a',calca='#2f2748',traje='terno',detalhe='#ffd23f',cabelo='#d5d5dc',pele='#8a5a3a',penteado='curto'),note,doc],loop='E pensar que uma semana antes:',batidas=[
b('humilha','escritorio','Meu chefe me humilhou na frente de todos. Foi o pior erro dele.','humilhou',P='eu',A='chefe'),
b('fala','escritorio','Aí ele falou que o projeto era dele. O MEU projeto.','projeto',A='chefe',B='eu',balao='Eu fiz tudo sozinho!'),
b('chat','quarto','De noite, ainda me mandou mensagem.','mensagem',nome='Chefe',mensagens=[X(texto='Agradece que você tem emprego',eu=False),X(texto='Aquele projeto era meu',eu=True),X(texto='Prova então kkkk',eu=False)]),
b('furia','quarto','Eu não chorei. Eu fiquei quieta e com muita raiva.','raiva',A='eu'),
b('revela','quarto','Porque eu tinha salvo todas as versões do arquivo.','arquivo',O='note',P='eu'),
b('tempo','escritorio','Uma semana depois, ele foi apresentar pro dono.','dono',P='chefe',texto='1 SEMANA DEPOIS'),
b('fala','escritorio','O dono só fez uma pergunta.','pergunta',A='dono',B='chefe',balao='Explica essa conta aqui.'),
b('encolhe','escritorio','Ele travou. Não sabia explicar nada.','travou',A='chefe',P='dono'),
b('prova','escritorio','Aí eu abri o arquivo, com o meu nome e a data.','nome',P='eu',O='doc',A='chefe'),
b('expulsa','escritorio','O dono mandou ele embora ali mesmo.','embora',A='dono',B='chefe',texto='DEMITIDO'),
b('vence','escritorio','E ofereceu a cadeira dele pra mim.','cadeira',A='eu',B='chefe',texto='NOVA CHEFE'),
b('chat','quarto','De noite, adivinha quem mandou mensagem.','adivinha',nome='Ex-chefe',mensagens=[X(texto='Oi, tudo bem?',eu=False),X(texto='Tem vaga aí?',eu=False),X(texto='Manda currículo 😘',eu=True)])])
