"""AGENTES v2. Escolhe o tema, cria 3 roteiros por momentos, elege o melhor, revisa, compila e julga quadros reais.
python criador.py <canal> [slug] ["tema"]"""
import sys,os,re,json,time,random,threading,copy,subprocess,base64,io; from pathlib import Path; from concurrent.futures import ThreadPoolExecutor
sys.dont_write_bytecode=True; A=Path(__file__).parent; os.chdir(A); import ouro as OU, agente as G, dramaturgo as D, momentos as M, canais as K
from filelock_simples import vez
def ia(p,t=.8,im=()): vez(); return G.ia(p,t,im)[0]
TIPOS=dict(raiox=0)
def catalogo(c):
    b=[f'- {k}: {m["mostra"]}. Slots: {SL.get(k) or ", ".join(m["slots"])}. Ex: "{m["ex"]}"'+(f' (lugar fixo: {m["lug"]})' if m['lug'] else '') for k,m in M.MOM.items() if k in c['momentos']]; return '\n'.join(b)
SL=dict(raiox='orgao ('+'|'.join(M.ORG)+'), efeito ('+'|'.join(M.EFE)+'), rotulo (texto curto)',conta='P, de (numero), ate (numero), prefixo ("R$" ou ""), sufixo ("graus", "dias", "km"...)',ficha='A, numero (ex "500 KG"), rotulo (ex "peso")',enche='P, liquido ('+'|'.join(M.LIQ)+')',chat='nome (quem escreve), mensagens (2 a 4, [{"texto":"ate 45 letras","eu":false}])',fala='A, B, balao (ate 40 letras, o que A diz)',expulsa='A, B, texto (1 palavra, ex "DEMITIDO")',tempo='P, texto (ex "30 DIAS DEPOIS")',planeta='A (astro), texto (curto)',orbita='A (astro), B (astro ou objeto que vem caindo)',desce='P, de (numero), ate (numero), calor (graus no fim)',prensa='O, resiste (true se O aguenta, false se esmaga)',testa='O1 (o que cai), O2 (onde cai), reacao (boom|fumaca|agua|faisca|gelo|fogo)',funciona='O, P, fx (faisca|fumaca|agua|gelo)',apagao='P, acende (true acende as luzes, false apaga)',vence='A (vencedor), B (derrotado), texto',dentro='A (quem ataca), B (alvo); use micro ou objetos')
ELENCO=f'''ELENCO: 3 a 7 itens. Cada um: "id" (minusculo, sem espaco), "tipo" e campos:
- pessoa: pele, roupa, calca, cabelo, detalhe (cores #rrggbb), penteado (curto|longo|crespo|careca|bobes), chapeu ({"|".join(x for x in D.CHAPEUS if x)} ou ""), traje (terno|jaleco|""), barba (true/false), oculos (true/false)
- bicho: especie ({" ".join(D.ESPECIES)})
- pronto: nome ({" ".join(D.PRONTOS)})
- astro: nome ({" ".join(D.ASTROS)})
- micro: nome ({" ".join(M.MICRO)})
- montado (qualquer outra coisa): "partes" com 5 a 14 formas [{{"forma":"{"|".join(D.FORMAS)}","tam":[largura,altura,profundidade],"pos":[x,y,z],"cor":"#rrggbb","metal":false,"brilha":false,"inclina":0}}]; "pos" e o CENTRO da forma, chao em y=0, tamanho total perto de 1, frente em z positivo. Precisa dar para reconhecer pela silhueta e pelas cores.'''
def modelo(c):
    ch=next(k for k,v in K.CANAIS.items() if v is c); o=OU.OURO[ch]; el=json.dumps([x if x['tipo']!='montado' else {**x,'partes':x['partes'] if n<1 else '(...)'} for n,x in enumerate(sorted(o['elenco'],key=lambda x:x['tipo']!='montado'))],ensure_ascii=False)
    return f'''EPISODIO MODELO deste canal (nivel exigido de ritmo, humor e frase curta; NAO repita o assunto):
TITULO: {o["titulo"]}
GANCHO NA TELA: {o.get("gancho","")}
ELENCO: {el}
'''+'\n'.join(json.dumps(b,ensure_ascii=False) for b in o['batidas'])+f'\nLOOP: {o["loop"]}\n'
def p_roteiro(c,tema): return f'''Voce cria Shorts virais de animacao 3D para o canal brasileiro {c["nome"]}. Tema: "{tema}".
COMO FUNCIONA: voce NAO escreve primeiro. Voce escolhe MOMENTOS visuais prontos e escreve a fala que descreve EXATAMENTE o que aquele momento mostra. Quem assiste sem som tem que entender.

FORMATO DO CANAL: {c["formato"]}

MOMENTOS DISPONIVEIS:
{catalogo(c)}

LUGARES: {" ".join(c["lugares"])} (use 2 a 4, so mude de lugar quando a historia mudar)
{ELENCO}

REGRAS:
- 10 a 13 batidas. Cada fala com 5 a 13 palavras, portugues falado do Brasil com acentos corretos, na 2a pessoa ("voce"){" ou 1a pessoa (relato: eu)" if c.get("relato") else ""}. Total 85 a 130 palavras.
- GANCHO (o mais importante): a fala 1 abre uma PERGUNTA na cabeca que so se resolve no fim. Ela ameaca, desafia ou promete algo para QUEM ASSISTE. Contar um fato nao e gancho.
  Fraco: "A Terra parou de girar, e tudo saiu voando." Forte: "Se a Terra parar agora, você sai voando a mil e seiscentos por hora."
  Fraco: "Seu pulmão fica assim." Forte: "Dá pra salvar um pulmão assim, preto de cigarro?"
  Fraco: "Ele me chamou de burra." Forte: "Meu chefe me humilhou na frente de todos. Foi o pior erro dele."{" NESTE CANAL a fala 1 e o titulo SEMPRE comecam com \"E se\" (ex: \"E se você ganhasse um real por segundo?\")." if c.get("ese") else ""}
- Batida 1: momento forte com o absurdo JA acontecendo e a frase mais chocante do video. Nada de "imagine", "voce sabia", "ola".
- A fala so cita coisas que o momento mostra. Se a fala diz "areia", o momento e o que enche de areia. Se cita um objeto, ele esta num slot.
- Uma historia so, com comeco, piora, virada perto de 70% e recompensa. Cada batida e CONSEQUENCIA da anterior. Comece varias com "So que", "Ai", "Entao", "Mas".
- Sempre os mesmos personagens. Nenhum momento repetido mais de 2 vezes, nunca 2 seguidas. Pelo menos 8 momentos diferentes.
- FRASE CURTA E SECA, como se conta para um amigo: sujeito, verbo, coisa concreta. No maximo 1 adjetivo por frase. Proibido: brutal, implacavel, colossal, impressionante, absurdamente, assustador, incrivel, aterrorizante.
- O nome falado e o do item do elenco: se o elenco tem rinoceronte, a fala diz rinoceronte. Nao cite bicho, objeto ou pessoa que nao esteja no elenco.
- Numeros e fatos verdadeiros. Na duvida, sem numero. Nada de sangue.
- "palavra": a palavra da fala em que a acao principal acontece.
- "gancho": frase GRANDE na tela desde o quadro 0, 2 a 7 palavras em 2 linhas separadas por | (ex: "VOCÊ TEM|3 SEGUNDOS", "POR QUE ELE|NÃO É ESMAGADO?"). Nao repete a fala: aumenta a curiosidade.
- "loop": frase final de 3 a 6 palavras terminada em ":" que emenda na fala da batida 1.
{'- "lutadores": [id, id] dos dois que se enfrentam.' if c.get("lut") else ''}
{modelo(c)}
EXEMPLO de casamento fala e momento: {{"momento":"paredes","lugar":"tumba","slots":{{"P":"voce"}},"fala":"Só que as paredes começam a se fechar em cima de você.","palavra":"fechar"}}
Responda JSON: {{"titulo":"ate 55 letras, curioso e especifico, 1 emoji","elenco":[...],{'"lutadores":["a","b"],' if c.get("lut") else ''}"batidas":[{{"momento":"...","lugar":"...","slots":{{}},"fala":"...","palavra":"...","texto":"0 a 14 letras, so em 3 ou 4 batidas"}}],"gancho":"...|...","loop":"..."}}'''
AC={k:v for k,v in [x.split(':') for x in 'voce:você voces:vocês entao:então nao:não tambem:também ate:até alguem:alguém ninguem:ninguém ja:já so:só la:lá ceu:céu chao:chão mao:mão maos:mãos coracao:coração cerebro:cérebro pulmao:pulmão pulmoes:pulmões orgao:órgão musculos:músculos musculo:músculo agua:água gas:gás predio:prédio predios:prédios aviao:avião oleo:óleo familia:família historia:história inicio:início minusculo:minúsculo minusculos:minúsculos campeao:campeão rapido:rápido proprio:próprio propria:própria proximo:próximo ultimo:último ultima:última unico:único unica:única milhoes:milhões milhao:milhão bilhoes:bilhões explosao:explosão pressao:pressão reacao:reação direcao:direção situacao:situação comecou:começou comeca:começa cabeca:cabeça forca:força pescoco:pescoço espaco:espaço atras:atrás tres:três mes:mês porem:porém alem:além facil:fácil dificil:difícil impossivel:impossível incrivel:incrível invisivel:invisível perigo:perigo voltara:voltará estao:estão sao:são vao:vão dao:dão mae:mãe irmao:irmão leao:leão tubarao:tubarão vulcao:vulcão furacao:furacão gorila:gorila'.split()]}
def acentua(s):
    def f(m):
        w=m.group(0); v=AC.get(w.lower()); return w if not v else v.upper() if w.isupper() and len(w)>1 else v.capitalize() if w[0].isupper() else v
    s=re.sub(r'[A-Za-z]+(?![A-Za-zÀ-ÿ])',f,str(s)) if s else s
    return re.sub(r'^Ai\b','Aí',s) if s else s
def conserta(r):
    """ajustes mecanicos sem mudar a historia"""
    if not isinstance(r,dict): return r
    for c in r.get('elenco') or []:
        if isinstance(c,dict): c['id']=re.sub(r'[^a-z0-9_]','',str(c.get('id','')).lower()) or 'x'
    ids={c.get('id') for c in r.get('elenco') or [] if isinstance(c,dict)}
    for b in r.get('batidas') or []:
        s=b.get('slots') or {}; b['slots']=s
        for k,v in list(s.items()):
            if k in('A','B','O','P','O1','O2','O3') and isinstance(v,str): s[k]=re.sub(r'[^a-z0-9_]','',v.lower())
        b['lugar']=M.MOM.get(b.get('momento'),{}).get('lug') or b.get('lugar'); b['texto']=acentua(str(b.get('texto') or '')[:16].strip()); b['fala']=acentua(b.get('fala','')); b['palavra']=acentua(b.get('palavra') or '')
    r['gancho']=quebra2(r.get('gancho')); r['loop']=acentua(r.get('loop','')); r['titulo']=acentua(r.get('titulo',''))
    return r
BICHOS={n:k for n,k in [l.split(':') for l in 'hipopotamo:hipopotamo urso:urso gorila:gorila leao:leao tigre:tigre lobo:lobo lobos:lobo crocodilo:crocodilo jacare:crocodilo tubarao:tubarao megalodon:tubarao baleia:baleia orca:baleia elefante:elefante rinoceronte:rinoceronte cobra:cobra aguia:aguia touro:touro cavalo:cavalo aranha:aranha escorpiao:aranha formiga:formiga formigas:formiga abelha:abelha abelhas:abelha rato:rato morcego:morcego dinossauro:dinossauro'.split()]}
def valida(r,c):
    E=[]; e=E.append
    if not isinstance(r,dict) or not r.get('batidas') or not r.get('elenco'): return ['faltou elenco ou batidas']
    ids={x.get('id'):x for x in r['elenco'] if isinstance(x,dict)}
    for i,x in ids.items():
        t=x.get('tipo'); ok=dict(bicho=('especie',D.ESPECIES),pronto=('nome',D.PRONTOS),astro=('nome',D.ASTROS),micro=('nome',M.MICRO)).get(t)
        if t not in('pessoa','montado') and not ok: e(f'{i}: tipo "{t}" nao existe')
        if ok and x.get(ok[0]) not in ok[1]: e(f'{i}: {t} "{x.get(ok[0])}" nao existe; escolha da lista ou use "montado"')
        if t=='montado':
            p=x.get('partes') or []
            if not 3<=len(p)<=16: e(f'{i}: montado precisa de 5 a 14 partes')
            for q in p:
                try: assert q['forma'] in D.FORMAS and len(q['tam'])==3==len(q['pos']) and all(isinstance(v,(int,float)) for v in q['tam']+q['pos']) and min(q['tam'])>0 and re.fullmatch('#[0-9a-fA-F]{6}',q['cor'])
                except Exception: e(f'{i}: parte invalida {str(q)[:90]}'); break
    bs=r['batidas']; n=sum(len(b.get('fala','').split()) for b in bs); ms=[b.get('momento') for b in bs]
    if not 9<=len(bs)<=14: e(f'sao {len(bs)} batidas; precisa de 10 a 13')
    if not 75<=n<=145: e(f'{n} palavras; precisa de 85 a 130')
    for j,b in enumerate(bs,1):
        k=b.get('momento'); tg=f'batida {j}'; s=b['slots']; w=[D.nz(x) for x in b.get('fala','').split()]
        if k not in M.MOM: e(f'{tag if 0 else tg}: momento "{k}" nao existe'); continue
        if k not in c['momentos']: e(f'{tg}: momento "{k}" nao e deste canal; use {c["momentos"]}')
        if b.get('lugar') not in c['lugares']+['subsolo','corte','espaco','laboratorio','rua','corpo','cerebro']: e(f'{tg}: lugar "{b.get("lugar")}" invalido; use {c["lugares"]}')
        if k=='dentro' and b.get('lugar') not in('corpo','cerebro'): b['lugar']='cerebro' if 'cerebro' in c['lugares'] else 'corpo'
        elif b.get('lugar') in('corte','subsolo') and not M.MOM[k]['lug']: b['lugar']=next(l for l in c['lugares'] if l not in('corte','subsolo'))
        for q in [x for x in M.MOM[k]['slots'] if x in('A','B','O','P','O1','O2','O3')]:
            if s.get(q) not in ids: e(f'{tg} ({k}): slot {q}="{s.get(q)}" precisa ser um id do elenco')
        usados=[s.get(q) for q in M.MOM[k]['slots'] if q in('A','B','O','P','O1','O2','O3')]
        if len(set(usados))<len(usados): e(f'{tg} ({k}): cada slot precisa de um id diferente')
        if k=='orbita' and ids.get(s.get('A'),{}).get('tipo')!='astro' or k=='planeta' and ids.get(s.get('A'),{}).get('tipo')!='astro': e(f'{tg}: {k} precisa de astro em A')
        if k in('fala','humilha','prova','expulsa') and any(ids.get(s.get(q),{}).get('tipo') not in('pessoa','bicho') for q in M.MOM[k]['slots'] if q in('A','B','P')): e(f'{tg}: {k} precisa de pessoas')
        if k in('cava','pensa','sobe') and ids.get(s.get('P'),{}).get('tipo') not in('pessoa','bicho'): e(f'{tg}: {k} precisa de pessoa ou bicho em P')
        if k=='enche' and s.get('liquido') not in M.LIQ: e(f'{tg}: liquido invalido')
        if k=='raiox' and (s.get('orgao') not in M.ORG or s.get('efeito') not in M.EFE): e(f'{tg}: raiox com orgao ou efeito invalido')
        if k in('conta','desce'):
            try: s['de']=float(s.get('de') or 0); s['ate']=float(s['ate']); assert s['de']!=s['ate']
            except Exception: e(f'{tg}: {k} precisa de "de" e "ate" numericos e diferentes')
        if k=='chat' and not(isinstance(s.get('mensagens'),list) and 1<len(s['mensagens'])<=4): e(f'{tg}: chat precisa de 2 a 4 mensagens')
        if not 3<=len(w)<=16: e(f'{tg}: fala com {len(w)} palavras; use 7 a 15')
        if b.get('palavra') and D.nz(str(b['palavra']).split()[0]) not in w: b['palavra']=''
    if len(set(ms))<7: e(f'so {len(set(ms))} momentos diferentes; use 8 ou mais')
    for j in range(len(ms)-1):
        if ms[j]==ms[j+1] and ms[j]!='ficha': e(f'batidas {j+1} e {j+2} repetem "{ms[j]}"')
    for k in set(ms):
        if ms.count(k)>({'raiox':4,'fala':3,'golpe':3,'conta':3}.get(k,2)): e(f'momento "{k}" usado {ms.count(k)} vezes')
    if not str(r.get('loop','')).strip().endswith(':') or not 2<=len(str(r.get('loop')).split())<=8: e('loop precisa de 3 a 6 palavras e terminar com ":"')
    if bs and D.nz(r.get('loop','')) and D.nz(bs[0].get('fala','')).startswith(D.nz(r['loop'])): e('o loop repete o comeco da fala 1; ele deve ser uma ponte (ex: "E tudo isso porque, do nada:")')
    g=str(r.get('gancho') or ''); E+=[] if 2<=len(g.replace('|',' ').split())<=8 and max(map(len,g.split('|')))<=20 else ['falta "gancho": 2 a 7 palavras em 2 linhas com | e ate 20 letras por linha']
    if c.get('ese') and bs and not (D.nz(bs[0].get('fala','')).startswith('ese') and D.nz(r.get('titulo','')).startswith('ese')): e('neste canal a fala 1 e o titulo comecam com "E se"')
    if c.get('lut') and not(isinstance(r.get('lutadores'),list) and len(r['lutadores'])==2 and all(i in ids for i in r['lutadores'])): e('faltou "lutadores" com 2 ids')
    tudo=' '.join(b.get('fala','') for b in bs)+' '+str(r.get('loop',''))+' '+str(r.get('titulo','')); esp={x.get('especie') for x in ids.values()}|{x.get('nome') for x in ids.values()}|{i for i,x in ids.items() if x.get('tipo')=='montado'}
    for nome,k in BICHOS.items():
        if re.search(r'(?<![a-z])'+nome+r'(?![a-z])',D.unicodedata.normalize('NFKD',tudo.lower()).encode('ascii','ignore').decode()) and not any(k in str(q) for q in esp): e(f'a fala cita "{nome}" mas nao ha esse bicho no elenco; troque a palavra ou o elenco')
    ad=re.findall(r'\b(brutal\w*|implac\w+|coloss\w+|impressionant\w+|absurdament\w+|assustador\w*|incr[ií]ve\w+|aterroriz\w+|avassalador\w*)\b',tudo,re.I)
    if len(ad)>2: e(f'adjetivos demais ({", ".join(ad[:6])}); corte e use acao concreta')
    if re.search(r'assista|veja de novo|de novo para|confira',str(r.get('loop','')),re.I): e('o loop nao pode pedir para assistir; tem que ser o comeco natural da frase 1')
    if re.search(r'inscrev|curt[ae] |coment[ae]|compartilh',' '.join(b.get('fala','') for b in bs),re.I): e('sem pedir curtida ou inscricao')
    return E
def roteiro(c,tema,t=.9):
    p=p_roteiro(c,tema); fb=''; r=None; H=[]
    for v in range(5):
        r=conserta((G.forte(p) if t<.8 and not fb else None) or ia(p+fb,t if not fb else .5)); e=valida(r,c); H.append(len(e))
        if not e: return r,H
        fb='\n\nSua versao: '+json.dumps(r,ensure_ascii=False)+'\nCORRIJA e devolva o JSON completo:\n- '+'\n- '.join(e[:16])
    return None,H+e[:3]
def escolhe_tema(c,usados,canal=''):
    import dados_reais as R; ac,fr,rec=R.canal(canal)
    r=ia(f'''Voce e estrategista do canal de Shorts {c["nome"]} (Brasil). Formato: {c["formato"]}
O QUE JA FUNCIONOU ou e muito buscado (views reais): {c["temas"]}
MAIS VISTOS HOJE: {ac}
O QUE FRACASSOU ou ja repetiu demais: {c["evita"]} {fr}
TITULOS RECENTES (proibido repetir o assunto): {rec+list(usados)}
Crie 8 temas NOVOS no espirito do que funcionou, sem copiar. Cada um precisa: acontecer com a pessoa comum, ter perigo, ganho ou absurdo imediato, e dar para MOSTRAR com estes momentos: {" ".join(c["momentos"])}.
De nota de 0 a 100 para a chance de alguem parar o dedo no primeiro segundo. Responda JSON {{"temas":[{{"tema":"frase especifica","nota":90,"por_que":"..."}}]}}''',1.0); L=sorted(r['temas'],key=lambda x:-float(x.get('nota',0))); return L[0]['tema'],L
def elege(c,tema,rs):
    if len(rs)==1: return 0,{}
    t='\n\n'.join(f'ROTEIRO {i}: {r["titulo"]}\n'+'\n'.join(f'- [{b["momento"]}] {b["fala"]}' for b in r['batidas'])+f'\n- {r["loop"]}' for i,r in enumerate(rs)); j=ia(f'Voce e o chefe exigente do canal {c["nome"]}. Tema: {tema}. Escolha o roteiro com MAIOR retencao: gancho mais forte, historia que faz sentido de ponta a ponta, fala que combina com o momento entre colchetes, tensao crescente, final satisfatorio, fatos corretos.\n{t}\nResponda JSON {{"melhor":0,"notas":[0],"motivo":"..."}}',.2)
    try: i=int(j['melhor']); return (i if 0<=i<len(rs) else 0),j
    except Exception: return 0,j
def quebra2(t):
    t=acentua(re.sub(r'\s*(\n|\|)\s*','|',str(t or '').strip())).upper()
    if '|' not in t and len(t)>12: w=t.split(); m=(len(w)+1)//2; t=' '.join(w[:m])+'|'+' '.join(w[m:])
    return t
def afia(c,tema,r):
    """so o gancho: cria 8 aberturas para a mesma cena e fica com a mais forte"""
    b=r['batidas'][0]; j=ia(f'''Voce e especialista em abertura de Shorts no Brasil. Canal {c["nome"]}. Video: {r["titulo"]}. Na primeira cena aparece: {M.MOM[b["momento"]]["mostra"]} {json.dumps(b["slots"],ensure_ascii=False)[:150]}.
Historia: {" ".join(x["fala"] for x in r["batidas"])}
Abertura atual: "{b["fala"]}" / tela: "{r.get("gancho")}"
Escreva 8 aberturas de 7 a 14 palavras que combinem com a cena e abram uma pergunta que so o fim do video responde: ameaca direta a quem ve, desafio, contradicao ou segredo. Tem que ser verdade e a historia tem que cumprir. Em saude, nada de alarmismo (cirurgia, morte, doenca grave) se for raro. Portugues falado com acentos.{' TODAS comecam com "E se".' if c.get('ese') else ''}
De nota 0 a 100 pensando em quem esta passando o dedo rapido. Responda JSON {{"aberturas":[{{"fala":"...","tela":"2 a 6 palavras|em 2 linhas","nota":80}}]}}''',.9); n=copy.deepcopy(r)
    for x in sorted(j.get('aberturas',[]),key=lambda x:-float(x.get('nota',0))):
        n['batidas'][0].update(fala=acentua(x.get('fala','')),palavra=''); n['gancho']=quebra2(x.get('tela',''))
        if not valida(n,c): return n
    return r
def revisa(c,r):
    L='\n'.join(f'{i+1}. [{b["momento"]}: {M.MOM[b["momento"]]["mostra"]} | {json.dumps(b["slots"],ensure_ascii=False)[:160]}] {b["fala"]}' for i,b in enumerate(r['batidas']))
    j=ia(f'''Revise a narracao deste Short do canal {c["nome"]}. Entre colchetes esta o que aparece na tela.
{L}
LOOP: {r["loop"]}
Reescreva cada fala para: (1) descrever o que aparece na tela; (2) ligar uma na outra como historia unica; (3) portugues falado natural, com acentos e concordancia; (4) tirar fato falso ou numero duvidoso: se voce nao tem certeza, troque por frase sem numero; em saude, mente e seguranca nada de alarmismo, diagnostico, 'sem cura', morte certa ou conselho perigoso, e diga 'em casos raros' quando for raro; (5) a primeira ser impossivel de ignorar; (6) o loop emendar certinho na fala 1, como se a fala 1 fosse a continuacao dele; (7) frases CURTAS e secas, verbo forte, no maximo 1 adjetivo, sem palavras como brutal, implacavel, impressionante. Mantenha a mesma quantidade e 5 a 13 palavras cada. Nao troque personagens.
Responda JSON {{"falas":["..."],"loop":"...","titulo":"{r["titulo"]} (melhore se puder, ate 55 letras, 1 emoji)"}}''',.4); n=copy.deepcopy(r)
    if len(j.get('falas',[]))==len(r['batidas']):
        for b,f in zip(n['batidas'],j['falas']): b['fala']=re.sub(r'^\d+\.\s*|\[[^\]]*\]\s*','',str(f)).strip(); b['fala']=acentua(b['fala'])
        n['loop']=acentua(str(j.get('loop') or r['loop'])); n['titulo']=re.sub(r'\s*\(melhore.*','',str(j.get('titulo') or r['titulo']))[:70]
        if not valida(n,c): return n
    return r
def grava(c,r,P):
    f=copy.deepcopy(r); b0=copy.deepcopy(f['batidas'][0]); b0.update(fala=f['loop'],palavra='',texto=''); f['batidas'].append(b0); J=lambda n,o:(P/n).write_text(json.dumps(o,ensure_ascii=False,indent=1),'utf8'); J('final.json',f); J('roteiro.json',dict(titulo=f['titulo'],voz=c['voz'],ritmo=c.get('ritmo','+18%'),batidas=[dict(id='b'+chr(97+i//26)+chr(97+i%26),fala=b['fala']) for i,b in enumerate(f['batidas'])]))
def ff(): return os.environ.get('FFMPEG') or 'ffmpeg'
def produz(c,r,P,voz=True):
    grava(c,r,P); env={**os.environ,'PASTA':P.relative_to(A).as_posix()}
    if voz: subprocess.run([sys.executable,'narracao.py',ff()],env=env,check=True,capture_output=True)
    t=json.loads((P/'tempos.json').read_text('utf8')); ep=M.compila(json.loads((P/'final.json').read_text('utf8')),t,{**c['estilo'],**(r.get('extra') or {})}); (P/'episodio.json').write_text(json.dumps(ep,ensure_ascii=False),'utf8'); subprocess.run([sys.executable,'som.py'],env=env,check=True,capture_output=True); return t
def quadros(P,t):
    from PIL import Image; bs=t['batidas']; ts=[x for b in bs for x in(b['ini']+.4*(b['fim']-b['ini']),b['ini']+.8*(b['fim']-b['ini']))]; s=P.relative_to(A).as_posix(); subprocess.run([sys.executable,'render.py','quadros',','.join(f'{x:.2f}' for x in ts),str(P/'folha.png')],env={**os.environ,'PASTA':s},check=True,capture_output=True); d=Path(os.environ['PILOTO_TMP'])/('quadros_'+s.replace('/','_')); o=[]
    for i in range(len(bs)):
        im=Image.new('RGB',(560,498)); [im.paste(Image.open(d/f'{2*i+j:05d}.jpg').resize((280,498)),(280*j,0)) for j in(0,1)]; b=io.BytesIO(); im.save(b,'JPEG',quality=80); o.append(base64.b64encode(b.getvalue()).decode())
    return o
def julga(r,im): return ia('Voce e um juiz de video RIGOROSO. Cada imagem mostra 2 momentos (esquerda e direita) de uma batida, na ordem. Ignore a legenda. De nota 0 a 10 para QUANTO a imagem mostra o que a fala diz, com o objeto certo, visivel, grande e bem enquadrado. 9-10 = da para entender sem som; 5 = falta algo citado; 0-3 = nao tem relacao, tela vazia ou personagem cortado.\nFALAS:\n'+'\n'.join(f'{i+1}. {b["fala"]}' for i,b in enumerate(r['batidas']))+'\nResponda JSON {"batidas":[{"n":1,"vejo":"o que aparece","nota":7,"conserto":"mudanca concreta"}]}',.2,im)['batidas'][:len(r['batidas'])]
med=lambda j: sum(float(x['nota']) for x in j)/max(1,len(j))
def cria(canal,slug,tema=None,usados=()):
    c=K.CANAIS[canal]; P=A/'episodios'/slug; P.mkdir(parents=True,exist_ok=True); t0=time.time(); log=dict(canal=canal)
    if not tema: tema,log['temas']=escolhe_tema(c,list(usados),canal)
    log['tema']=tema
    with ThreadPoolExecutor(3) as x: R=list(x.map(lambda t: roteiro(c,tema,t),(.7,.9,1.05)))
    rs=[r for r,_ in R if r]; log['tentativas']=[h for _,h in R]
    if not rs: raise RuntimeError(f'{slug}: nenhum roteiro valido {log["tentativas"]}')
    i,log['eleicao']=elege(c,tema,rs); r=afia(c,tema,revisa(c,rs[i])); t=produz(c,r,P); j=julga(r,quadros(P,t)); hist=[round(med(j),1)]; melhor=(med(j),r,j)
    for _ in range(2):
        ruins=[x for x in j if float(x['nota'])<7]
        if not ruins or med(j)>=8.6: break
        n=conserta(ia(p_roteiro(c,tema)+'\n\nVERSAO ATUAL: '+json.dumps(r,ensure_ascii=False)+'\nUm juiz VIU o video pronto. Nestas batidas a imagem nao combina com a fala:\n'+'\n'.join(f'- batida {x["n"]} (nota {x["nota"]}): aparece "{x["vejo"]}"' for x in ruins)+'\nPara cada uma, reescreva a FALA para contar o que aparece, ou troque o momento. Se um objeto montado esta irreconhecivel, refaca com mais partes ou troque por um pronto. Mantenha o resto igual. Devolva o JSON completo.',.5))
        e=valida(n,c)
        if e: n=conserta(ia(p_roteiro(c,tema)+'\n\nSua versao: '+json.dumps(n,ensure_ascii=False)+'\nCORRIJA: '+'; '.join(e[:12]),.4)); e=valida(n,c)
        if e: hist.append('invalida'); continue
        r=n; t=produz(c,r,P); j=julga(r,quadros(P,t)); hist.append(round(med(j),1))
        if med(j)>melhor[0]: melhor=(med(j),r,j)
    m,r,j=melhor; t=produz(c,r,P); quadros(P,t); log.update(juiz=hist,nota=round(m,1),notas=[x['nota'] for x in j],segundos=round(time.time()-t0),duracao=t['duracao'],titulo=r['titulo']); (P/'log.json').write_text(json.dumps(log,ensure_ascii=False,indent=1),'utf8'); print(f'{canal:18} nota {m:.1f} {hist} {t["duracao"]:.0f}s | {r["titulo"]} | {log["segundos"]}s',flush=True); return m
if __name__=='__main__': cria(sys.argv[1],sys.argv[2] if len(sys.argv)>2 else 'v2_'+sys.argv[1].replace('pt-BR','br').replace('-','_'),sys.argv[3] if len(sys.argv)>3 else None)
