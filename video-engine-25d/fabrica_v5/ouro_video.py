"""Recompila e renderiza os 15 modelos em MP4 e valida. Saida: videos_prontos/"""
import sys,os,json,subprocess,shutil; import criador as C, canais as K, ouro; sys.path.insert(0,str(C.A.parent/'pipeline')); from video_validator import validate_short_mp4; D=C.A/'videos_prontos'; D.mkdir(exist_ok=True)
for c in sys.argv[1:] or list(ouro.OURO):
    P=C.A/'episodios'/('ouro_'+c.replace('pt-BR','br').replace('-','_'))
    try:
        r=C.conserta(ouro.OURO[c]); novo=' '.join([b['fala'] for b in r['batidas']]+[r['loop']]); velho=' '.join(b['fala'] for b in json.loads((P/'tempos.json').read_text('utf8'))['batidas']) if (P/'tempos.json').exists() else ''; C.produz(K.CANAIS[c],r,P,voz=novo!=velho); subprocess.run([sys.executable,'render.py','video',C.ff()],env={**os.environ,'PASTA':P.relative_to(C.A).as_posix(),'ABAS':'6'},check=True,capture_output=True); f=D/(K.CANAIS[c]['nome'].replace('?','').replace('.','').strip()+'.mp4'); shutil.copy(P/'video.mp4',f); print(f.name,validate_short_mp4(P/'video.mp4',max_duration_sec=120.0,require_vertical=True)[1],flush=True)
    except Exception as e: print(c,'ERRO',(getattr(e,'stderr',None) or repr(e).encode()).decode('utf8','replace')[-300:],flush=True)
