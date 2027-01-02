"""Agente roteirista+diretor (Gemini). Uso: python agente.py <slug> "<tema>" ["<canal>"]. Grava episodios/<slug>/."""
import sys,os,json,re,time,random,urllib.request,urllib.error; from pathlib import Path
sys.dont_write_bytecode=True; A=Path(__file__).parent; sys.path.insert(0,str(A.parent/'pipeline')); import common; import dramaturgo as D
MODELOS=([os.environ['IA_MODELO']]*4 if os.environ.get('IA_MODELO') else ['gemini-flash-lite-latest'])+['gemini-flash-lite-latest','gemini-flash-latest','gemini-3-flash-preview']
FORTES=['gemini-3.8-flash','gemini-3.7-flash','gemini-3.6-flash','gemini-3.5-flash','gemini-3-flash-preview']
LEVES=['gemini-3.5-flash-lite','gemini-3.1-flash-lite']; ESGOTADO=set(); USO={}
def _pede(m,p,temp,imgs=(),espera=90):
    common.load_env(); k=os.environ['GEMINI_API_KEY']
    q=urllib.request.Request(f'https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent?key={k}',data=json.dumps({"contents":[{"role":"user","parts":[{"text":p}]+[{"inline_data":{"mime_type":"image/jpeg","data":i}} for i in imgs]}],"generationConfig":{"temperature":temp,"responseMimeType":"application/json","maxOutputTokens":30000}}).encode(),headers={"Content-Type":"application/json"})
    try: r=json.loads(urllib.request.urlopen(q,timeout=espera).read())
    except urllib.error.HTTPError as e:
        c=e.read().decode('utf8','replace')
        if e.code==429 and 'PerDay' in c: ESGOTADO.add(m)
        raise RuntimeError(f'{m} HTTP {e.code}') from None
    o=json.loads(re.sub(r'^```(?:json)?|```$','',''.join(x.get('text','') for x in r['candidates'][0]['content']['parts'] if not x.get('thought')).strip())); o=o[0] if isinstance(o,list) and o and isinstance(o[0],dict) else o
    if not isinstance(o,dict): raise RuntimeError(f'{m} sem objeto JSON')
    USO[m]=USO.get(m,0)+1; return o
def forte(p,temp=.9):
    """Modelos melhores: cada um tem cota gratuita propria por dia. None se todos estiverem indisponiveis."""
    for m in FORTES:
        if m in ESGOTADO: continue
        try: return _pede(m,p,temp,espera=240)
        except Exception as e: print('  (forte)',str(e)[:80],file=sys.stderr)
def ia(p,temp=.8,imgs=()):
    """Modelos leves, alternando entre eles; se acabarem, usa um forte."""
    ult=None
    for v in range(8):
        L=[m for m in LEVES if m not in ESGOTADO] or [m for m in FORTES if m not in ESGOTADO]
        if not L: break
        m=L[(v+os.getpid())%len(L)]
        try: return _pede(m,p,temp,imgs),m
        except Exception as e: ult=str(e)[:120]; time.sleep(min(25,3*(v+1))+random.random()*2)
    raise RuntimeError('IA indisponivel: '+str(ult))
ESCRITA='''Voce escreve Shorts virais brasileiros de animacao 3D. Canal: {canal}. Tema: "{tema}".
Escreva a NARRACAO em 12 a 15 batidas curtas (5 a 17 palavras cada, 120 a 155 palavras no total), em portugues do Brasil falado.
COMO PRENDER:
- Batida 1: direto na acao, com o acontecimento mais absurdo JA acontecendo. Comece com "Se voce...", "Esse..." ou equivalente. Nada de "voce sabia", "imagine", "ola".
- So escreva o que da para DESENHAR com objetos e personagens concretos. Nada de tela com dados, sentimentos, pensamentos, nem coisas abstratas. Poucos personagens (1 a 3), sempre os mesmos.
- A historia faz sentido de ponta a ponta: cada batida e consequencia da anterior, sem trocar de assunto nem de lugar sem motivo.
- Cada batida e uma COISA VISIVEL acontecendo (algo cai, quebra, enche, ataca, cresce, some). Nunca uma batida so de opiniao ou resumo.
- Cada solucao ou avanco cria um problema pior. Ligue com "So que", "Ai", "Entao", "Mas".
- Numeros concretos e verdadeiros. Se nao tiver certeza de um numero, nao use. Nao invente fato historico, estudo ou data. Se for relato ou batalha hipotetica, tudo bem ser ficcao.
- Uma virada surpreendente perto de 70% e uma recompensa clara antes do fim.
- Ultima batida: 3 a 7 palavras terminando em ":" que emenda naturalmente na batida 1 (o video repete em loop).
- Proibido pedir curtida, inscricao ou comentario. Sem sangue.
EXEMPLO DE QUALIDADE (outro tema, NAO copie o assunto):
"Se voce cavar um buraco no quintal e nao parar mais, voce chega no MAGMA." / "So que logo nos primeiros metros, o buraco enche de agua." / "Entao voce enfia um tubo de aco e joga a agua toda pra fora." / "Ai vem o calor, e a pa nao aguenta." / "Entao entra a broca de diamante, que mastiga ate granito." / "E agora vem a pior ideia possivel: jogar agua la embaixo." / "Ela vira vapor na mesma hora, e sobe com TUDO!" / "Entao voce poe uma turbina na boca do buraco, e a sua casa acende." / "E tudo comeca igualzinho:"
Responda JSON: {{"titulo":"titulo de ate 60 letras com 1 emoji","clima":"alegre|suspense|epico|leve","falas":["..."]}}'''
def catalogo(): return f'''ELENCO (3 a 8 itens; cada um com id minusculo e "tamanho" mini|pequeno|medio|grande|gigante):
- {{"id":"ladrao","tipo":"pessoa","tamanho":"medio","pele":"#b9744a","roupa":"#7a4a2c","detalhe":"#ffd23f","cabelo":"#2b1a12","penteado":"curto|longo|crespo|careca|bobes","chapeu":"coroa|obra|cartola|farao|elmo|astronauta|palha|bone|medico|chifres ou vazio","barba":true,"oculos":false,"calca":"#3a2a1c","traje":"terno|jaleco ou vazio"}}
- {{"id":"fera","tipo":"bicho","especie":"...","tamanho":"grande"}} especies: {" ".join(D.ESPECIES)}
- {{"id":"carro","tipo":"pronto","nome":"...","tamanho":"grande"}} nomes: {" ".join(D.PRONTOS)}
- {{"id":"lua","tipo":"astro","nome":"{"|".join(D.ASTROS)}","tamanho":"gigante"}}
- Qualquer outra coisa voce MONTA: {{"id":"bloco","tipo":"montado","tamanho":"grande","partes":[{{"forma":"{"|".join(D.FORMAS)}","tam":[largura,altura,profundidade],"pos":[x,y,z],"cor":"#rrggbb","metal":false,"brilha":false,"inclina":0}}]}} com 4 a 14 partes, y=0 no chao, z positivo vem para a frente. Capriche para dar para reconhecer.
LUGARES: {" ".join(D.LUG)}
ACOES de qualquer item: {" ".join(D.MOV)} ("ataca" e "corre_ate" exigem "com": outro id em cena)
ACOES so de pessoa: {" ".join(D.POSES)}
ACOES de "ambiente": {" ".join(D.AMB)} ("inunda" exige "com": {"|".join(D.LIQ)}; enche o lugar, otimo para areia, agua, lava)
POSICOES: {" ".join(D.POS)} | PLANOS: geral (mostra tudo), medio, close (rosto ou detalhe), baixo (deixa imponente), cima, segue (acompanha quem se move)'''
EDITOR='''Voce e o editor-chefe exigente de Shorts do canal {canal}. Tema: "{tema}". Narracao atual:
{falas}
Procure e CONSERTE: (1) batida que nao e consequencia da anterior ou muda de assunto; (2) fato cientifico ou historico falso ou inventado (troque por algo verdadeiro ou remova); (3) coisa impossivel de desenhar com objetos; (4) portugues errado, sem acento ou artificial; (5) primeira frase fraca; (6) falta de virada ou recompensa; (7) ultima frase que nao emenda na primeira.
Mantenha 12 a 15 batidas de 5 a 17 palavras, 120 a 155 palavras no total, ultima com 3 a 7 palavras e ":" no fim.
Responda JSON: {{"problemas":["..."],"falas":["versao final completa, batida por batida"]}}'''
DIRECAO='''Voce dirige animacao 3D vertical para Shorts. Transforme esta narracao em cenas usando SOMENTE o catalogo.
TITULO: {titulo}
FALAS (copie cada uma EXATAMENTE, na ordem, uma batida por fala):
{falas}

{cat}

REGRAS:
- A imagem mostra LITERALMENTE o que a fala diz naquele instante. Se a fala cita um objeto, ele esta em cena. Nunca use objeto sem relacao com a fala.
- Batida 1: a primeira acao ja e um movimento forte no quadro 0.
- "mostra": para cada batida, liste 1 a 3 ligacoes palavra da fala -> id em cena que a representa. Se o objeto citado nao existe no catalogo, MONTE. Confira a cor e o formato reais do objeto.
- Toda batida tem 1 a 4 acoes e pelo menos uma MUDA a cena. "palavra" e a palavra da fala em que a acao acontece.
- Varie lugares, planos e acoes (8 ou mais acoes diferentes no video). Nao repita o mesmo plano 3 vezes.
- Elenco de 5 a 9 itens, 3 ou mais que nao sejam pessoa. Tamanhos coerentes entre si.
- "explode" so para o que explode de verdade; "pega_fogo" so para fogo. Para quebrar ou sumir use tomba, cai ou desaparece.
- em_cena: 2 a 4 itens, em posicoes diferentes. O foco e quem age.
- Use um detalhe engracado recorrente (um bichinho ou objeto) em 3 ou mais batidas.
- "texto": so em 4 a 6 batidas, ate 14 letras, com numero ou palavra forte. Nas outras deixe "".
- Na ultima batida volte ao lugar e a situacao da batida 1.
Responda JSON:
{{"elenco":[...],"batidas":[{{"fala":"...","lugar":"rua","plano":"geral","foco":"id","mostra":[{{"palavra":"carro","id":"carro"}}],"em_cena":[{{"id":"carro","pos":"centro"}},{{"id":"ladrao","pos":"esquerda"}}],"acoes":[{{"quem":"carro","faz":"cai","palavra":"carro","com":""}}],"texto":"","texto_palavra":""}}]}}'''
def gerar(slug,tema,canal):
    t0=time.time(); P=A/'episodios'/slug; P.mkdir(parents=True,exist_ok=True); log=dict(tema=tema,tentativas=[])
    fb=''
    for _ in range(5):
        h,mod=ia(ESCRITA.format(canal=canal,tema=tema)+fb); f=h.get('falas',[]); n=sum(len(x.split()) for x in f); er=[]
        if not 11<=len(f)<=16: er.append(f'sao {len(f)} batidas, precisa de 12 a 15')
        if not 105<=n<=172: er.append(f'deu {n} palavras, precisa de 120 a 155')
        er+=[f'batida {i+1} tem {len(x.split())} palavras, maximo 18' for i,x in enumerate(f) if len(x.split())>18]
        if f and not f[-1].strip().endswith(':'): er.append('a ultima batida precisa terminar com ":"')
        log['tentativas'].append(dict(etapa='escrita',modelo=mod,erros=er))
        if not er: break
        fb='\n\nSua versao anterior: '+json.dumps(h,ensure_ascii=False)+'\nCORRIJA: '+'; '.join(er)
    # EDITOR: segunda leitura, corrige logica, fatos e o que nao da para desenhar
    e,mod=ia(EDITOR.format(tema=tema,canal=canal,falas='\n'.join(f'{i+1}. {x}' for i,x in enumerate(f))),.3); g=e.get('falas',[]); n2=sum(len(x.split()) for x in g)
    log['tentativas'].append(dict(etapa='editor',modelo=mod,erros=[],problemas=e.get('problemas')))
    if 11<=len(g)<=16 and 105<=n2<=172 and max(len(x.split()) for x in g)<=18 and g[-1].strip().endswith(':'): f=g
    (P/'falas.json').write_text(json.dumps(f,ensure_ascii=False,indent=1),'utf8')
    p=DIRECAO.format(titulo=h['titulo'],falas='\n'.join(f'{i+1}. {x}' for i,x in enumerate(f)),cat=catalogo()); fb=''; er=['x']
    for _ in range(6):
        r,mod=ia(p+fb,.6)
        if isinstance(r,dict):
            r.update(titulo=h['titulo'],clima=h.get('clima','alegre'))
            for b,x in zip(r.get('batidas',[]),f): b['fala']=x
        er=D.validar(r)
        if len(r.get('batidas',[]))!=len(f): er.append(f'precisa de exatamente {len(f)} batidas')
        log['tentativas'].append(dict(etapa='direcao',modelo=mod,erros=er))
        if not er: break
        fb='\n\nSua versao anterior: '+json.dumps(r,ensure_ascii=False)+'\nCORRIJA estes erros e devolva o JSON COMPLETO:\n- '+'\n- '.join(er[:20])
    log.update(ok=not er,segundos=round(time.time()-t0)); J=lambda n,o:(P/n).write_text(json.dumps(o,ensure_ascii=False,indent=1),'utf8'); J('agente_log.json',log); J('batidas.json',r)
    print(slug,'OK' if not er else 'REPROVADO','|',' -> '.join(f"{x['etapa']}:{len(x['erros'])} erros" for x in log['tentativas']),'|',log['segundos'],'s |',mod); [print('   ',e) for e in er[:5]]
    if er: return 1
    P.joinpath('pedido_direcao.txt').write_text(p,'utf8'); ep,rot=D.traduzir(r); J('episodio.json',ep); J('roteiro.json',rot); return 0
if __name__=='__main__': sys.exit(gerar(sys.argv[1],sys.argv[2],sys.argv[3] if len(sys.argv)>3 else 'curiosidades'))
