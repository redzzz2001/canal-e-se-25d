"""Roda varios canais em paralelo. python lote.py [canal ...]"""
import sys,os,subprocess; from concurrent.futures import ThreadPoolExecutor; import canais as K
L=sys.argv[1:] or list(K.CANAIS); N=int(os.environ.get('JUNTOS','5'))
def f(c):
    p=subprocess.run([sys.executable,'criador.py',c],capture_output=True,text=True,encoding='utf8',errors='replace'); print((p.stdout.strip().splitlines() or [f'{c} FALHOU: '+(p.stderr.strip().splitlines() or ['?'])[-1][:260]])[-1],flush=True)
with ThreadPoolExecutor(N) as x: list(x.map(f,L))
