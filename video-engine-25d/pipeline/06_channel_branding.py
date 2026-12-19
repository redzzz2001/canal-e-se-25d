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
    "pt-BR-sobreviver": {
        "description": (
            "O que fazer se o elevador despencar? Como escapar de um carro afundando ou de um ataque de tubarão?\n\n"
            "Aqui no MANUAL DO PERIGO você aprende todo dia às 15h o erro fatal que 99% cometem "
            "e a técnica real que pode salvar a sua vida — tudo em animação 2.5D!\n\n"
            "Inscreva-se e comente qual situação extrema você quer ver no próximo episódio!"
        ),
        "keywords": '"manual do perigo" "como sobreviver" "sobrevivencia" "dicas de sobrevivencia" "animacao 2.5d" "shorts"',
    },
    "pt-BR-batalha": {
        "description": (
            "100 humanos vs 1 gorila. 1 bilhão de formigas vs 1 T-Rex. 1 tanque de guerra vs 10.000 drones.\n\n"
            "Aqui no QUEM VENCE? simulamos as batalhas mais absurdas em 4 rounds todo dia às 16h30!\n\n"
            "Inscreva-se e comente quem você acha que venceria o próximo confronto!"
        ),
        "keywords": '"quem vence" "batalha" "100 humanos vs gorila" "animacao 2.5d" "shorts" "comparacao"',
    },
    "pt-BR-terror": {
        "description": (
            "Relatos assustadores em 1ª pessoa, regras bizarras da madrugada e histórias de arrepiar "
            "para ouvir no escuro — todo dia às 22h30.\n\n"
            "Inscreva-se no TERROR DA MADRUGADA... se tiver coragem."
        ),
        "keywords": '"terror da madrugada" "relatos de terror" "historias de terror" "creepypasta" "shorts" "medo"',
    },
    "pt-BR-corpo": {
        "description": (
            "O que acontece com o seu cérebro após 48h sem dormir? O que 1 energético faz no seu coração minuto a minuto?\n\n"
            "Aqui no CORPO EXPLICADO você descobre todo dia às 10h30 como o corpo humano funciona de verdade, "
            "em animações 2.5D rápidas e viciantes!\n\n"
            "Inscreva-se e comente qual curiosidade sobre o corpo você quer ver no próximo episódio!"
        ),
        "keywords": '"corpo explicado" "corpo humano" "ciencia" "saude" "curiosidades" "animacao 2.5d" "shorts"',
    },
    "pt-BR-negocios": {
        "description": (
            "Como a Blockbuster recusou comprar a Netflix. O erro de 1 clique que custou 440 milhões. "
            "As jogadas de gênio e fracassos bilionários das maiores empresas do mundo!\n\n"
            "Aqui no JOGADA BILIONÁRIA você acompanha todo dia às 19h30 histórias reais de dinheiro e negócios em animação 2.5D.\n\n"
            "Inscreva-se e comente qual empresa ou bilionário você quer ver no próximo episódio!"
        ),
        "keywords": '"jogada bilionaria" "negocios" "empresas" "bilionarios" "dinheiro" "animacao 2.5d" "shorts"',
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
    parser.add_argument(
        "--channel",
        default="pt-BR",
        choices=[
            "pt-BR", "pt-BR-real", "pt-BR-sobreviver", "pt-BR-batalha",
            "pt-BR-corpo", "pt-BR-negocios", "pt-BR-reddit", "pt-BR-terror", "en-US",
        ],
    )
    args = parser.parse_args()
    apply_branding(args.channel)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
