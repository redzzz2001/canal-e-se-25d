"""Juiz visual: olha os quadros REAIS de cada batida e manda o diretor refazer o que nao bate com a fala. python juiz.py <slug>"""
import sys,os,json,base64,io,subprocess; from pathlib import Path; from PIL import Image
sys.dont_write_bytecode=True; import agente as G, dramaturgo as D; A=Path(__file__).parent; P=A/'episodios'/sys.argv[1]; s=sys.argv[1]
def quadros():
    t=json.loads((P/'tempos.json').read_text('utf8'))['batidas']; ts=[x for b in t for x in(b['ini']+.38*(b['fim']-b['ini']),b['ini']+.82*(b['fim']-b['ini']))]
    subprocess.run([sys.executable,str(A/'render.py'),'quadros',','.join(f'{x:.2f}' for x in ts),str(P/'folha.png')],env={**os.environ,'PASTA':'episodios/'+s},check=True,stdout=subprocess.DEVNULL); d=Path(os.environ['PILOTO_TMP'])/f'quadros_episodios_{s}'; r=[]
    for i in range(len(t)):
        im=Image.new('RGB',(560,498)); [im.paste(Image.open(d/f'{2*i+j:05d}.jpg').resize((280,498)),(280*j,0)) for j in(0,1)]; b=io.BytesIO(); im.save(b,'JPEG',quality=82); r.append(base64.b64encode(b.getvalue()).decode())
    return r
def julga(r,im):
    j,_=G.ia('Voce e um juiz de video RIGOROSO. Cada imagem mostra 2 momentos (esquerda e direita) de uma batida, na ordem. Ignore a legenda. De nota 0 a 10 para QUANTO a imagem mostra o que a fala diz, com o objeto certo, visivel, grande e bem enquadrado. 9-10 = da para entender sem som; 5 = falta algo citado; 0-3 = nao tem relacao, tela vazia ou personagem cortado.\nFALAS:\n'+'\n'.join(f'{i+1}. {b["fala"]}' for i,b in enumerate(r['batidas']))+'\nResponda JSON {"batidas":[{"n":1,"vejo":"o que aparece","nota":7,"conserto":"mudanca concreta usando objetos, posicao, plano ou acao"}]}',.2,im); return j['batidas']
def media(j): return sum(float(x['nota']) for x in j)/len(j)
r=json.loads((P/'batidas.json').read_text('utf8')); im=quadros(); j=julga(r,im); m0=media(j); hist=[round(m0,1)]; melhor=(m0,r,j)
for volta in range(int(os.environ.get('VOLTAS','2'))):
    ruins=[x for x in j if float(x['nota'])<8]
    if not ruins: break
    fb='\n\nSua versao atual: '+json.dumps(r,ensure_ascii=False)+'\nO JUIZ VIU O VIDEO PRONTO e reprovou estas batidas:\n'+'\n'.join(f'- batida {x["n"]} (nota {x["nota"]}): na tela aparece "{x["vejo"]}". Conserto: {x["conserto"]}' for x in ruins)+'\nConserte so essas, mantenha as boas, e devolva o JSON COMPLETO.'; base=(P/'pedido_direcao.txt').read_text('utf8'); er=[]; n=None
    for _ in range(4):
        n,_m=G.ia(base+fb+('\nErros tecnicos a corrigir: '+'; '.join(er[:15]) if er else ''),.5)
        if isinstance(n,dict):
            n.update(titulo=r['titulo'],clima=r['clima']); [b.__setitem__('fala',o['fala']) for b,o in zip(n.get('batidas',[]),r['batidas'])]
        er=D.validar(n); 
        if not er and len(n['batidas'])!=len(r['batidas']): er=['numero de batidas mudou']
        if not er: break
    if er: break
    r=n; (P/'episodio.json').write_text(json.dumps(D.traduzir(r)[0],ensure_ascii=False,indent=1),'utf8'); im=quadros(); j=julga(r,im); m=media(j); hist.append(round(m,1))
    if m>melhor[0]: melhor=(m,r,j)
m,r,j=melhor; (P/'batidas.json').write_text(json.dumps(r,ensure_ascii=False,indent=1),'utf8'); (P/'episodio.json').write_text(json.dumps(D.traduzir(r)[0],ensure_ascii=False,indent=1),'utf8'); (P/'juiz.json').write_text(json.dumps(dict(historico=hist,batidas=j),ensure_ascii=False,indent=1),'utf8'); print(s,'juiz:',' -> '.join(map(str,hist)),'| fica',round(m,1),'| abaixo de 6:',[x['n'] for x in j if float(x['nota'])<6])
