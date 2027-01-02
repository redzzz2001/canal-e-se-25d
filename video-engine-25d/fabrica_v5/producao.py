"""Producao na nuvem: agentes -> Juiz -> MP4 -> ffprobe -> agenda no YouTube. python producao.py <canal> [--sem-upload]
Abaixo da nota minima NADA e postado."""
import sys,os,json,shutil,subprocess,time,datetime as dt,importlib.util; from pathlib import Path
A=Path(__file__).parent; os.chdir(A); RAIZ=A.parent; sys.path.insert(0,str(RAIZ/'pipeline'))
os.environ.setdefault('PILOTO_TMP',str(Path(os.environ.get('RUNNER_TEMP') or os.environ.get('TEMP') or '/tmp'))); NOTA=float(os.environ.get('NOTA_MINIMA','7'))
def mod(n,f): s=importlib.util.spec_from_file_location(n,RAIZ/'pipeline'/f); m=importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
STATUS=RAIZ/'data/fabrica_v5'
def ficha(canal):
    f=STATUS/f'{canal}.json'
    try: return json.loads(f.read_text('utf8'))
    except Exception: return {}
def status(canal,estado,episodio=None,**k):
    """um arquivo por canal (estado de hoje + historico): o site le ao vivo e os jobs paralelos nunca conflitam"""
    STATUS.mkdir(parents=True,exist_ok=True); br=dt.timezone(dt.timedelta(hours=-3)); ep=ficha(canal).get('episodios',[])+([episodio] if episodio else []); (STATUS/f'{canal}.json').write_text(json.dumps(dict(canal=canal,estado=estado,quando=dt.datetime.now(br).isoformat(timespec='seconds'),**k,episodios=ep[-120:]),ensure_ascii=False,indent=1),'utf8')
POR_DIA=int(os.environ.get('VIDEOS_POR_DIA','1'))  # igual ao VIDEOS_POR_DIA do api/trigger.js do site
def feitos_hoje(hist):
    """quantos videos do canal foram criados hoje (horario de Brasilia): disparo repetido nao duplica"""
    br=dt.timezone(dt.timedelta(hours=-3)); return sum(dt.datetime.fromisoformat(e['created_at']).astimezone(br).date()==dt.datetime.now(br).date() for e in hist.get('episodes',[]) if e.get('created_at'))
def estreia(canal,hist):
    """o episodio aprovado do canal abre a fabrica nova; depois quem cria e o agente"""
    import ouro; o=ouro.OURO.get(canal); return o if o and not any(e.get('channel')==canal and e.get('motor')=='v5' for e in hist.get('episodes',[])) else None
def main():
    canal=sys.argv[1]; sobe='--sem-upload' not in sys.argv; yt=mod('yt','05_youtube_upload.py'); hist=dict(episodes=ficha(canal).get('episodios',[]))
    if sobe and '--agente' not in sys.argv and feitos_hoje(hist)>=POR_DIA: print(f'{canal}: ja tem video de hoje, nada a fazer'); return 0
    if sobe:
        ok,msg=yt.preflight_check_auth(canal)
        if not ok: print(f'::error title={canal} sem login::{msg}. Refaca o login do canal.'); status(canal,'sem_login',motivo='Login do YouTube expirado. Rode o religar_canais.ps1.'); return 2
    import criador,canais,agente; slug=f"{dt.datetime.now():%Y%m%d_%H%M}_{canal.replace('pt-BR','br').replace('-','_')}"; P=A/'episodios'/slug; nota=0; erro=''; o=None if '--agente' in sys.argv else estreia(canal,hist)
    if o:
        P.mkdir(parents=True,exist_ok=True); criador.produz(canais.CANAIS[canal],criador.conserta(json.loads(json.dumps(o))),P); nota=10; log=dict(tema=o['titulo'],nota=None,origem='estreia')
    else:
        for v in range(2):
            try: nota=criador.cria(canal,slug,usados=[e.get('tema') or e.get('title','') for e in hist.get('episodes',[]) if e.get('channel')==canal][-20:])
            except Exception as e: erro=str(e)[:200]; print('tentativa falhou:',erro); continue
            if nota>=NOTA: break
        print('modelos usados:',agente.USO,'| cota esgotada:',sorted(agente.ESGOTADO))
        if nota<NOTA:
            m=f'nota {nota:.1f}, minimo {NOTA:g}' if nota else erro or 'sem roteiro'; print(f'::error title={canal} nao postou::{m}'); status(canal,'reprovado' if nota else 'falhou',nota=round(nota,1),motivo=m); return 3
        log=json.loads((P/'log.json').read_text('utf8'))
    subprocess.run([sys.executable,'render.py','video',criador.ff()],env={**os.environ,'PASTA':f'episodios/{slug}'},check=True); mp4=P/'video.mp4'
    from video_validator import validate_short_mp4; ok,msg=validate_short_mp4(mp4,max_duration_sec=120.0,require_vertical=True); print('ffprobe:',msg)
    if not ok: status(canal,'falhou',motivo=msg[:200]); return 4
    r=json.loads((P/'final.json').read_text('utf8')); pack=P/'publish_pack.json'; nome=canais.CANAIS[canal]['nome']; pack.write_text(json.dumps(dict(project=slug,title=r['titulo'],description=f"{r['batidas'][0]['fala']}\n\nAnimação 3D original do canal {nome}.",tags=[nome.lower(),'animacao 3d','curiosidades','shorts'],hashtags=['#shorts','#animacao3d','#curiosidades'],video_file=str(mp4),thumbnail_file=None),ensure_ascii=False,indent=1),'utf8')
    if not sobe: print('pronto sem upload:',mp4); return 0
    O=mod('orq','run_dual_channel.py'); cfg=json.loads((RAIZ/'config/channels.json').read_text('utf8'))['channels'].get(canal) or dict(schedule_hour_local=12,schedule_minute_local=15); O.load_history=lambda: hist; quando=O.compute_next_publish_at(canal,{**cfg,'schedule_enabled':True}); vid=yt.upload_from_pack(pack,channel=canal,privacy='private',publish_at=quando,interactive=False)
    if not vid: status(canal,'falhou',motivo='o YouTube recusou o envio'); return 5
    ep=dict(slug=slug,channel=canal,title=r['titulo'],tema=log['tema'],nota_juiz=log['nota'],created_at=dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds'),scheduled_publish_at=quando,youtube_url=f'https://youtu.be/{vid}',status='scheduled',motor='v5')
    status(canal,'agendado',episodio=ep,titulo=r['titulo'],tema=log['tema'],nota=log['nota'],origem=log.get('origem','agente'),gancho=r.get('gancho','').replace('|',' '),publica_em=quando,url=f'https://youtu.be/{vid}'); return 0
if __name__=='__main__':
    try: raise SystemExit(main())
    except Exception as e: status(sys.argv[1],'falhou',motivo=str(e)[:200]) if '--sem-upload' not in sys.argv else None; raise
