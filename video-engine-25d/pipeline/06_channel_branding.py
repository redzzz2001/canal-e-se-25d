#!/usr/bin/env python3
"""
Atualiza automaticamente a descrição e palavras-chave do canal no YouTube
via YouTube Data API v3 (brandingSettings).
Obs: A API do YouTube não permite trocar a foto de perfil (avatar) por código;
use o arquivo assets/branding/avatar_e_se.png no YouTube Studio (1 clique).
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import log_line
import importlib.util

PIPE_DIR = Path(__file__).resolve().parent


def _load_upload_mod():
    spec = importlib.util.spec_from_file_location("yt_upload", PIPE_DIR / "05_youtube_upload.py")
    mod = importlib.util.module_from_spec(spec)
    assert spec and spec.loader
    spec.loader.exec_module(mod)
    return mod


CHANNEL_BRANDING = {
    "pt-BR": {
        "description": (
            "E se o seu QI dobrasse todo dia? E se você ganhasse R$1 a cada passo? "
            "E se um botão misterioso mudasse as regras da realidade?\n\n"
            "Aqui no canal E se... você acompanha histórias animadas em 2.5D rápidas, "
            "viciantes e cheias de reviravoltas todos os dias.\n\n"
            "Inscreva-se para não perder o próximo episódio e comente sua ideia de 'E se...'!"
        ),
        "keywords": '"e se" "animacao 2.5d" "historias animadas" "curiosidades" "shorts" "plot twist"',
    },
    "pt-BR-real": {
        "description": (
            "O homem que vendeu a Torre Eiffel duas vezes. O oficial que impediu a 3ª Guerra Mundial "
            "com uma única decisão. Golpes impossíveis, fugas inacreditáveis e casos reais que parecem filme.\n\n"
            "Aqui no ISSO ACONTECEU! você descobre todo dia uma história real surpreendente em animação 2.5D.\n\n"
            "Inscreva-se e comente qual história real absurda você quer ver no próximo episódio!"
        ),
        "keywords": '"isso aconteceu" "historias reais" "fatos reais" "curiosidades historicas" "animacao 2.5d" "shorts"',
    },
    "pt-BR-reddit": {
        "description": (
            "As histórias mais viciantes, dramas familiares, vinganças geniais, memes e casos de karma instantâneo "
            "da internet — narrados todo dia às 10h!\n\n"
            "Inscreva-se no Rei do Reddit e comente o que você faria no lugar de cada pessoa!"
        ),
        "keywords": '"rei do reddit" "historias do reddit" "karma instantaneo" "relatos" "shorts" "historias"',
    },
    "en-US": {
        "description": (
            "What if your IQ doubled every single day? What if every step paid you $1? "
            "What if a mysterious button broke the rules of reality?\n\n"
            "Welcome to What if... — fast-paced 2.5D animated stories with wild escalations "
            "and plot twists every single day.\n\n"
            "Subscribe so you never miss the next episode and drop your 'What if...' idea in the comments!"
        ),
        "keywords": '"what if" "2.5d animation" "animated stories" "shorts" "plot twist" "hypothetical"',
    },
}


def apply_branding(channel: str) -> None:
    up = _load_upload_mod()
    creds = up.get_channel_credentials(channel, interactive=True)
    from googleapiclient.discovery import build

    youtube = build("youtube", "v3", credentials=creds)
    mine = youtube.channels().list(part="id,brandingSettings", mine=True).execute()
    items = mine.get("items") or []
    if not items:
        raise RuntimeError("Nenhum canal encontrado na conta autenticada.")

    ch = items[0]
    ch_id = ch["id"]
    branding = ch.get("brandingSettings", {})
    ch_settings = branding.get("channel", {})
    cfg = CHANNEL_BRANDING[channel]

    ch_settings["description"] = cfg["description"]
    ch_settings["keywords"] = cfg["keywords"]
    branding["channel"] = ch_settings

    youtube.channels().update(
        part="brandingSettings",
        body={"id": ch_id, "brandingSettings": branding},
    ).execute()
    log_line("YT_BRANDING", f"Descrição e palavras-chave do canal [{channel}] ({ch_id}) atualizadas com sucesso!")


def main() -> int:
    parser = argparse.ArgumentParser(description="Atualiza descrição e keywords do canal no YouTube")
    parser.add_argument("--channel", default="pt-BR", choices=["pt-BR", "pt-BR-real", "pt-BR-reddit", "en-US"])
    args = parser.parse_args()
    apply_branding(args.channel)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
