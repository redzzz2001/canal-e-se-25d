"""python painel.py <saida.png> slug...  junta 1 quadro por batida de varios episodios e imprime os roteiros."""
import json,sys,os; from pathlib import Path; from PIL import Image,ImageDraw; sys.stdout.reconfigure(encoding='utf8'); S=sys.argv[2:]; W,H=150,267; d=Path(os.environ['PILOTO_TMP']); sh=Image.new('RGB',(W*14,(H+16)*len(S)),'white'); dr=ImageDraw.Draw(sh)
for l,s in enumerate(S):
    P=Path('episodios')/s; r=json.loads((P/'final.json').read_text('utf8')); g=json.loads((P/'log.json').read_text('utf8')) if (P/'log.json').exists() else {}; print('\n##',s,r['titulo'],g.get('juiz'),g.get('notas')); dr.text((3,l*(H+16)+2),s,fill='black')
    for i,b in enumerate(r['batidas'][:14]):
        print(f' {i+1} {b["momento"]}: {b["fala"]}'); f=d/f'quadros_episodios_{s}'/f'{2*i+(i%2):05d}.jpg'
        if f.exists(): sh.paste(Image.open(f).resize((W,H)),(i*W,l*(H+16)+16))
sh.save(sys.argv[1])
