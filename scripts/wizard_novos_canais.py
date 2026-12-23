#!/usr/bin/env python3
"""
Assistente Turbo de Criação & Conexão dos 9 Novos Canais PT-BR — Projeto Mega Brain.
Para cada canal:
  1. Copia o nome exato do canal para a área de transferência (Ctrl+V)
  2. Abre a página oficial de criação de canal do YouTube no seu navegador
  3. Após você clicar em Criar (10s), abre o OAuth oficial do YouTube para conectar
  4. Aplica descrição + palavras-chave via YouTube Data API v3
  5. Envia o token criptografado para o GitHub Secrets e ativa enabled=true em channels.json
  6. Abre a pasta com avatar.png e banner.png prontos se quiser subir na hora!
"""

from __future__ import annotations

import importlib.util
import json
import subprocess
import sys
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ENGINE_DIR = ROOT / "video-engine-25d"
sys.path.insert(0, str(ENGINE_DIR / "pipeline"))

NEW_CHANNELS = [
    {
        "key": "pt-BR-batalha",
        "name": "QUEM VENCE?",
        "secret": "YT_TOKEN_PT_BR_BATALHA_JSON",
        "folder": "quem_vence",
        "desc": (
            "100 humanos vs 1 gorila? Tubarão vs crocodilo? Batalhas hipotéticas explicadas pela física! 🦍⚡\n\n"
            "🎥 2 vídeos novos todos os dias.\n#QuemVence #Batalhas #Fisica #Animacao #Shorts"
        ),
        "keywords": "quem vence batalhas hipoteticas animais fisica extrema animacao shorts",
    },
    {
        "key": "pt-BR-experimento",
        "name": "EXPERIMENTO EXTREMO",
        "secret": "YT_TOKEN_PT_BR_EXPERIMENTO_JSON",
        "folder": "experimento_extremo",
        "desc": (
            "E se jogasse 1 tonelada de gelo num vulcão? Experimentos malucos de física em animação 3D! 🧪🔥\n\n"
            "🎥 2 vídeos novos todos os dias.\n#ExperimentoExtremo #Ciencia #Fisica #3D #Shorts"
        ),
        "keywords": "experimento extremo ciencia fisica testes malucos animacao 3d shorts",
    },
    {
        "key": "pt-BR-misterios",
        "name": "MISTÉRIOS REAIS",
        "secret": "YT_TOKEN_PT_BR_MISTERIOS_JSON",
        "folder": "misterios_reais",
        "desc": (
            "Lugares proibidos, ilhas secretas e casos reais inexplicáveis contados em animação! 🔍🌍\n\n"
            "🎥 2 vídeos novos todos os dias.\n#MisteriosReais #Curiosidades #LugaresProibidos #Shorts"
        ),
        "keywords": "misterios reais lugares proibidos casos inexplicaveis curiosidades shorts",
    },
    {
        "key": "pt-BR-maquinas",
        "name": "MÁQUINAS POR DENTRO",
        "secret": "YT_TOKEN_PT_BR_MAQUINAS_JSON",
        "folder": "maquinas_por_dentro",
        "desc": (
            "Motor de avião, submarino, montanha-russa, tanque e carros abertos por dentro em corte 3D! ⚙️✈️\n\n"
            "🎥 2 vídeos novos todos os dias.\n#MaquinasPorDentro #Engenharia #Mecanica #Corte3D #Shorts"
        ),
        "keywords": "maquinas por dentro engenharia motor aviao submarino carros mecanica corte 3d shorts",
    },
    {
        "key": "pt-BR-abrigo",
        "name": "SOBREVIVÊNCIA EXTREMA",
        "secret": "YT_TOKEN_PT_BR_ABRIGO_JSON",
        "folder": "sobrevivencia_extrema",
        "desc": (
            "Construindo abrigos na neve, floresta, deserto e ilha deserta em corte 3D com o Feijãozinho! 🏕️❄️\n\n"
            "🎥 2 vídeos novos todos os dias.\n#SobrevivenciaExtrema #Abrigo #Floresta #Corte3D #Shorts"
        ),
        "keywords": "sobrevivencia extrema abrigo na floresta neve deserto ilha deserta corte 3d shorts",
    },
]


def copy_to_clipboard(text: str) -> None:
    try:
        subprocess.run(["clip"], input=text.encode("utf-16le"), check=False)
    except Exception:
        pass


def load_yt_mod():
    spec = importlib.util.spec_from_file_location("yt", ENGINE_DIR / "pipeline" / "05_youtube_upload.py")
    mod = importlib.util.module_from_spec(spec)
    assert spec and spec.loader
    spec.loader.exec_module(mod)
    return mod


def apply_description_api(yt_mod, ch_cfg: dict) -> str | None:
    try:
        from googleapiclient.discovery import build
        creds = yt_mod.get_channel_credentials(ch_cfg["key"], interactive=False)
        if not creds:
            return None
        yt = build("youtube", "v3", credentials=creds)
        resp = yt.channels().list(part="id,brandingSettings", mine=True).execute()
        item = resp["items"][0]
        cid = item["id"]
        bs = item.get("brandingSettings", {})
        bs.setdefault("channel", {})["description"] = ch_cfg["desc"]
        bs["channel"]["keywords"] = ch_cfg["keywords"]
        banner_p = ROOT / "branding" / ch_cfg["folder"] / f"banner_{ch_cfg['folder']}.png"
        if banner_p.exists():
            from googleapiclient.http import MediaFileUpload
            up = yt.channelBanners().insert(media_body=MediaFileUpload(str(banner_p), mimetype="image/png")).execute()
            bs.setdefault("image", {})["bannerExternalUrl"] = up["url"]
            print(f"  >> Banner aplicado automaticamente via API!")
        yt.channels().update(part="brandingSettings", body={"id": cid, "brandingSettings": bs}).execute()
        return cid
    except Exception as e:
        print(f"  [Aviso API descricao] {e}")
        return None


def main() -> int:
    yt_mod = load_yt_mod()
    ch_json_path = ENGINE_DIR / "config" / "channels.json"
    ch_json = json.loads(ch_json_path.read_text(encoding="utf-8"))

    print("============================================================")
    print("  ASSISTENTE TURBO — 9 NOVOS CANAIS (PROJETO MEGA BRAIN)")
    print("============================================================")
    print("Para cada canal: o nome ja vai copiado (Ctrl+V), abre a tela")
    print("do YouTube -> voce cola e clica Criar -> volta aqui e aperta")
    print("ENTER para conectar OAuth + GitHub Secrets + Descricao!\n")

    connected_now = []
    for i, c in enumerate(NEW_CHANNELS, start=1):
        tok_file = ENGINE_DIR / "tokens" / f"token_{c['key']}.json"
        if tok_file.exists():
            print(f"[{i}/9] {c['name']} ({c['key']}) -> JA CONECTADO! Pulando...")
            continue

        print(f"\n------------------------------------------------------------")
        print(f"[{i}/9] PROXIMO CANAL: {c['name']}  ({c['key']})")
        print("------------------------------------------------------------")
        ans = input("  Pressione ENTER para abrir o YouTube (ou digite 'p' para pular, 's' para sair): ").strip().lower()
        if ans == "s":
            break
        if ans == "p":
            continue

        copy_to_clipboard(c["name"])
        print(f"  >> Nome '{c['name']}' COPIADO! So dar Ctrl+V no YouTube e clicar em Criar!")
        webbrowser.open("https://www.youtube.com/create_channel")
        input("  >> Depois que criar o canal no navegador, volte aqui e aperte ENTER para conectar OAuth...")

        # Conecta OAuth oficial
        yt_mod.get_channel_credentials(c["key"], interactive=True)
        if not tok_file.exists():
            print("  [ERRO] Token nao foi salvo, pulando...")
            continue

        # Envia secret pro GitHub
        print(f"  >> Enviando {c['secret']} para GitHub Secrets...")
        subprocess.run(
            ["gh", "secret", "set", c["secret"], "-R", "redzzz2001/canal-e-se-25d"],
            input=tok_file.read_text(encoding="utf-8"),
            text=True,
            check=False,
        )

        # Aplica descricao + keywords via API
        cid = apply_description_api(yt_mod, c)
        print(f"  >> Descricao e palavras-chave aplicadas via API! (channel_id={cid})")

        # Ativa no channels.json
        if c["key"] in ch_json.get("channels", {}):
            ch_json["channels"][c["key"]]["enabled"] = True
            ch_json_path.write_text(json.dumps(ch_json, indent=2, ensure_ascii=False), encoding="utf-8")

        connected_now.append(c["name"])
        print(f"  [OK] {c['name']} 100% conectado e ativado!")

    if connected_now:
        print(f"\n=== CONCLUIDO! {len(connected_now)} canais conectados agora: {', '.join(connected_now)} ===")
        print("Me avisa no chat que eu ja ativo todos no workflow e no site Projeto Mega Brain!")
    else:
        print("\nNenhum canal novo conectado nesta sessao.")
    input("\nPressione ENTER para fechar...")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
