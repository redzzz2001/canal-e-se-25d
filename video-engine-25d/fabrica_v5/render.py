"""render.py quadros t1,t2..  -> folha de conferencia | render.py video <ffmpeg> [ini-fim] -> MP4 (o trecho reaproveita os demais quadros). Renderiza em abas paralelas com JPEG."""
import sys,os,json,time,subprocess,threading,functools,http.server,tempfile; from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from playwright.sync_api import sync_playwright
import os; A=Path(__file__).parent; B=A/os.environ['PASTA'] if os.environ.get('PASTA') else A; TMP=Path(os.environ.get('PILOTO_TMP',tempfile.gettempdir()))/('quadros_'+(os.environ.get('PASTA') or 'piloto').replace('/','_')); TMP.mkdir(parents=True,exist_ok=True)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
class SV(http.server.ThreadingHTTPServer): request_queue_size=256; daemon_threads=True
s=SV(('127.0.0.1',0),functools.partial(H,directory=str(A))); threading.Thread(target=s.serve_forever,daemon=True).start()
def lote(ts):
    with sync_playwright() as p:
        b=p.chromium.launch(headless=True,args=['--enable-webgl','--ignore-gpu-blocklist','--use-angle='+os.environ.get('ANGLE','d3d11')]); pg=b.new_page(viewport={'width':1080,'height':1920}); er=[]
        pg.on('console',lambda m: er.append(m.text) if m.type=='error' else None); pg.set_default_timeout(60000)
        for v in range(4):
            try:
                pg.goto(f'http://127.0.0.1:{s.server_port}/motor/index.html?ep='+(os.environ.get('PASTA') or '')); pg.wait_for_function('()=>window.PRONTO||window.ERRO'); e=pg.evaluate('window.ERRO')
            except Exception as x: e=str(x)[:200]
            if not e: break
            time.sleep(1+v)
        if e: raise RuntimeError(e)
        for i,t in ts: pg.evaluate('t=>window.quadro(t)',t); pg.screenshot(path=str(TMP/f'{i:05d}.jpg'),type='jpeg',quality=95)
        er and print('console:',set(x[:600] for x in er)); b.close()
def corre(ts,n):
    with ThreadPoolExecutor(n) as x: list(x.map(lote,[ts[k*len(ts)//n:(k+1)*len(ts)//n] for k in range(n)]))
t0=time.time()
if sys.argv[1]=='quadros':
    from PIL import Image,ImageDraw
    ts=[float(x) for x in sys.argv[2].split(',')]; corre(list(enumerate(ts)),min(3,len(ts))); W,Hh,c=300,533,7; sh=Image.new('RGB',(W*min(c,len(ts)),Hh*((len(ts)+c-1)//c)))
    for i,t in enumerate(ts): im=Image.open(TMP/f'{i:05d}.jpg').resize((W,Hh)); ImageDraw.Draw(im).text((4,4),f'{t:.2f}',fill='red'); sh.paste(im,(i%c*W,i//c*Hh))
    sh.save(sys.argv[3])
else:
    dur=json.loads((B/'tempos.json').read_text('utf8'))['duracao']; n=int(dur*30); de,ate=(float(x) for x in sys.argv[3].split('-')) if len(sys.argv)>3 else (0,dur); corre([(i,i/30) for i in range(n) if de<=i/30<=ate],int(os.environ.get('ABAS','4')))
    subprocess.run([sys.argv[2],'-v','error','-y','-framerate','30','-i',str(TMP/'%05d.jpg'),'-i',str(B/'audio/mix.wav'),'-frames:v',str(n),'-c:v','libx264','-preset','medium','-crf','17','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-shortest','-movflags','+faststart',str(B/('video.mp4' if os.environ.get('PASTA') else 'piloto_magma.mp4'))],check=True)
print('tempo',round(time.time()-t0,1))
