#!/usr/bin/env python3
"""
Agente 8 — Distribuição Instagram Reels (08_instagram_upload.py)
Publica automaticamente o mesmo MP4 vertical (9:16) no Instagram Reels usando a
Instagram Graph API oficial da Meta (conta Profissional/Criador), com legenda
otimizada + CTA do curso.

Como ativar quando quiser (100% gratuito):
  1. Transforme sua conta do Instagram em Profissional (Criador ou Comercial)
  2. Vincule a uma Página do Facebook e gere um Access Token de longa duração
     no Meta for Developers (permissões: instagram_basic, instagram_content_publish)
  3. Defina no .env (ou GitHub Secrets):
       IG_USER_ID=seu_id_numerico_instagram
       IG_ACCESS_TOKEN=seu_token_meta
  Obs: A API do Instagram exige uma URL pública temporária do MP4 para ingestão;
  este script faz upload temporário automático via tmpfiles.org (expira em 60min)
  se VIDEO_PUBLIC_URL não for informado.
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import OUTPUT_DIR, load_env, log_line

GRAPH_API = "https://graph.facebook.com/v21.0"


def upload_temp_video_url(mp4_path: Path) -> str:
    """Envia o MP4 temporariamente para tmpfiles.org (expira em 1h) para a Meta baixar."""
    res = subprocess.run(
        ["curl", "-sS", "-F", f"file=@{mp4_path}", "https://tmpfiles.org/api/v1/upload"],
        capture_output=True,
        text=True,
        timeout=180,
    )
    data = json.loads(res.stdout)
    url = data.get("data", {}).get("url", "")
    if not url:
        raise RuntimeError(f"Falha ao gerar URL temporária para Instagram: {res.stdout[:300]}")
    # tmpfiles exige '/dl/' na URL para download direto pela Meta
    return url.replace("tmpfiles.org/", "tmpfiles.org/dl/", 1).replace("http://", "https://", 1)


def _graph_post(endpoint: str, params: dict) -> dict:
    data = urllib.parse.urlencode(params).encode("utf-8")
    req = urllib.request.Request(f"{GRAPH_API}/{endpoint}", data=data, method="POST")
    with urllib.request.urlopen(req, timeout=60) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _graph_get(endpoint: str, params: dict) -> dict:
    qs = urllib.parse.urlencode(params)
    with urllib.request.urlopen(f"{GRAPH_API}/{endpoint}?{qs}", timeout=30) as resp:
        return json.loads(resp.read().decode("utf-8"))


def publish_reel_from_pack(pack_path: Path, course_cta: str = "") -> str | None:
    load_env()
    ig_user_id = os.environ.get("IG_USER_ID", "").strip()
    ig_token = os.environ.get("IG_ACCESS_TOKEN", "").strip()

    pack = json.loads(pack_path.read_text(encoding="utf-8"))
    hashtags = " ".join(pack.get("hashtags", ["#reels", "#animacao", "#historiasreais"]))
    caption = f"{pack.get('title', '')}\n\n{pack.get('description', '')}\n\n{course_cta}\n\n{hashtags}".strip()

    # Salva sempre a legenda pronta para copiar/colar caso a API ainda não esteja ligada
    caption_file = pack_path.with_name(f"{pack['project']}_instagram_caption.txt")
    caption_file.write_text(caption, encoding="utf-8")

    if not ig_user_id or not ig_token:
        log_line(
            "IG_UPLOAD",
            f"IG_USER_ID/IG_ACCESS_TOKEN não configurados ainda. Legenda pronta salva em {caption_file.name}.",
            "WARN",
        )
        return None

    mp4_path = Path(pack["video_file"])
    if not mp4_path.exists():
        raise RuntimeError(f"MP4 não encontrado: {mp4_path}")

    log_line("IG_UPLOAD", f"Preparando upload do Reel ({mp4_path.name})...")
    video_url = upload_temp_video_url(mp4_path)

    # 1. Cria o container de Reels
    container = _graph_post(
        f"{ig_user_id}/media",
        {
            "media_type": "REELS",
            "video_url": video_url,
            "caption": caption[:2200],
            "share_to_feed": "true",
            "access_token": ig_token,
        },
    )
    creation_id = container.get("id")
    if not creation_id:
        raise RuntimeError(f"Meta não retornou creation_id: {container}")

    # 2. Aguarda processamento do vídeo na Meta
    for _ in range(30):
        status = _graph_get(creation_id, {"fields": "status_code", "access_token": ig_token})
        code = status.get("status_code")
        if code == "FINISHED":
            break
        if code == "ERROR":
            raise RuntimeError(f"Erro no processamento do Reel pela Meta: {status}")
        time.sleep(5)

    # 3. Publica o Reel
    pub = _graph_post(
        f"{ig_user_id}/media_publish",
        {"creation_id": creation_id, "access_token": ig_token},
    )
    media_id = pub.get("id")
    log_line("IG_UPLOAD", f"Reel publicado no Instagram! media_id={media_id}")

    pack["instagram_media_id"] = media_id
    pack_path.write_text(json.dumps(pack, indent=2, ensure_ascii=False), encoding="utf-8")
    return media_id


def main() -> int:
    parser = argparse.ArgumentParser(description="Publicador Automático de Instagram Reels")
    parser.add_argument("--project", required=True)
    parser.add_argument("--cta", default="Quer aprender a criar animações 2.5D automáticas como essa? Link na bio!")
    args = parser.parse_args()
    pack_path = OUTPUT_DIR / f"{args.project}_publish_pack.json"
    publish_reel_from_pack(pack_path, course_cta=args.cta)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
