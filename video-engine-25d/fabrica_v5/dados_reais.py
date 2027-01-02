"""Views reais por canal (API publica do site). Vira 'o que funciona / o que fracassa' para o estrategista e evita tema repetido."""
import json,os,time,urllib.request,datetime as dt; from pathlib import Path
URL=os.environ.get('MEGABRAIN_API','https://analytics-yred.vercel.app/api/live'); F=Path(__file__).parent/'cache_live.json'
def live():
    if F.exists() and time.time()-F.stat().st_mtime<1800: return json.loads(F.read_text('utf8'))
    d=json.loads(urllib.request.urlopen(urllib.request.Request(URL,headers={'User-Agent':'MegaBrain/5'}),timeout=60).read()); F.write_text(json.dumps(d,ensure_ascii=False),'utf8'); return d
def canal(ch):
    """devolve (acertos, fracassos, titulos recentes). So julga video com mais de 48h no ar."""
    try: v=[x for x in live()['all_videos'] if x.get('channel_key')==ch and str(x.get('privacy','public'))=='public']
    except Exception: return [],[],[]
    lim=(dt.datetime.now(dt.timezone.utc)-dt.timedelta(hours=48)).isoformat(); m=sorted([x for x in v if str(x['published_at'])<lim],key=lambda x:-x['views']); rec=sorted(v,key=lambda x:str(x['published_at']),reverse=True)
    f=lambda L:[f"{x['title']} ({x['views']})" for x in L]; return f(m[:8]),f([x for x in m[-6:] if x['views']<400]),[x['title'] for x in rec[:25]]
