"""Fila unica entre processos: no maximo ~14 pedidos de IA por minuto (limite gratuito)."""
import os,time,tempfile; from pathlib import Path
F=Path(tempfile.gettempdir())/'megabrain_ia.vez'; L=F.with_suffix('.lock'); PASSO=60/float(os.environ.get('IA_RPM','14'))
def vez():
    while True:
        try: h=os.open(L,os.O_CREAT|os.O_EXCL); break
        except (FileExistsError,PermissionError):
            try:
                if time.time()-L.stat().st_mtime>10: L.unlink()
            except OSError: pass
            time.sleep(.05)
    try:
        try: p=float(F.read_text())
        except Exception: p=0
        q=max(time.time(),p+PASSO); F.write_text(str(q))
    finally:
        os.close(h)
        try: L.unlink()
        except OSError: pass
    time.sleep(max(0,q-time.time()))
