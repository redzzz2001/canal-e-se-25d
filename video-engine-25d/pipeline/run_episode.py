#!/usr/bin/env python3
"""
Orquestrador Completo da Fábrica 2.5D (pipeline/run_episode.py)
Executa os 4 agentes em sequência:
  1. Caçador de Tendências (01_trend_scout)
  2. Roteirista & Diretor JSON (02_episode_writer)
  3. Engenheiro de Áudio & Auto-Sync (03_audio_and_sync)
  4. Produção & Empacotamento MP4 + Thumbnail (04_render_and_pack)

Exemplos:
  python pipeline/run_episode.py --lang pt-BR --aspect 9:16 --tts edge
  python pipeline/run_episode.py --lang pt-BR --aspect 9:16 --tts elevenlabs
  python pipeline/run_episode.py --topic "E se cada passo que você der render 1 real" --tts elevenlabs
"""

from __future__ import annotations

import argparse
import importlib.util
import sys
import traceback
from pathlib import Path

PIPE_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(PIPE_DIR))
from common import log_line


def _load_mod(name: str, filename: str):
    spec = importlib.util.spec_from_file_location(name, PIPE_DIR / filename)
    mod = importlib.util.module_from_spec(spec)
    assert spec and spec.loader
    spec.loader.exec_module(mod)
    return mod


def main() -> int:
    parser = argparse.ArgumentParser(description="Orquestrador Multi-Agente de Episódios 2.5D")
    parser.add_argument("--lang", default="pt-BR", choices=["pt-BR", "en-US"])
    parser.add_argument("--aspect", default="9:16", choices=["9:16", "16:9"])
    parser.add_argument("--tts", default="elevenlabs", choices=["elevenlabs", "edge"])
    parser.add_argument("--topic", default=None, help="Tema manual opcional (senão o Agente 1 escolhe)")
    parser.add_argument("--crf", type=int, default=18)
    parser.add_argument("--preset", default="fast")
    parser.add_argument("--skip-render", action="store_true", help="Gera roteiro e áudio, mas pula o render MP4")
    args = parser.parse_args()

    log_line("ORCHESTRATOR", f"=== INÍCIO DA ROTINA (lang={args.lang}, aspect={args.aspect}, tts={args.tts}) ===")
    try:
        mod1 = _load_mod("trend_scout", "01_trend_scout.py")
        mod2 = _load_mod("episode_writer", "02_episode_writer.py")
        mod3 = _load_mod("audio_sync", "03_audio_and_sync.py")
        mod4 = _load_mod("render_pack", "04_render_and_pack.py")

        idea = mod1.select_idea(lang=args.lang, custom_topic=args.topic)
        slug = idea["slug"]

        mod2.generate_episode(idea, aspect=args.aspect)

        if args.tts == "edge":
            mod3.generate_audio_edge(slug)
        else:
            mod3.generate_audio_elevenlabs(slug)
        total_dur = mod3.sync_timings(slug)

        pack_path = mod4.render_and_pack(slug, crf=args.crf, preset=args.preset, skip_render=args.skip_render)
        log_line("ORCHESTRATOR", f"=== SUCESSO! Projeto={slug} | Duração={total_dur:.2f}s | Pack={pack_path} ===")
        return 0
    except Exception as e:
        log_line("ORCHESTRATOR", f"ERRO FATAL: {e}", "ERROR")
        log_line("ORCHESTRATOR", traceback.format_exc(), "ERROR")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
