#!/usr/bin/env python3
"""
Agente 7 — Analista de Métricas & Otimização Contínua (07_analytics_agent.py)
Lê views, likes, comentários e taxa de engajamento de todos os vídeos publicados
do canal via YouTube Data API v3 (usando o mesmo token já conectado), analisa os
padrões vencedores via Gemini e grava `data/analyst_insights.json`, que é lido
automaticamente pelo 01_trend_scout.py e 02_episode_writer.py nos próximos episódios.
"""

from __future__ import annotations

import argparse
import datetime
import importlib.util
import json
import re
import sys
from pathlib import Path

PIPE_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(PIPE_DIR))
from common import DATA_DIR, call_gemini_json, load_history, log_line


def _load_upload_mod():
    spec = importlib.util.spec_from_file_location("yt_upload", PIPE_DIR / "05_youtube_upload.py")
    mod = importlib.util.module_from_spec(spec)
    assert spec and spec.loader
    spec.loader.exec_module(mod)
    return mod


def extract_video_id(url: str | None) -> str | None:
    if not url:
        return None
    m = re.search(r"(?:youtu\.be/|v=|shorts/)([a-zA-Z0-9_-]{11})", url)
    return m.group(1) if m else None


def fetch_channel_metrics(channel: str = "pt-BR") -> list[dict]:
    up = _load_upload_mod()
    creds = up.get_channel_credentials(channel, interactive=False)
    if creds is None:
        log_line("ANALYST", f"Canal [{channel}] não conectado. Pulando coleta de métricas.", "WARN")
        return []

    from googleapiclient.discovery import build

    youtube = build("youtube", "v3", credentials=creds)

    # Coleta todos os vídeos do canal (via playlist de uploads) + histórico local
    mine = youtube.channels().list(part="contentDetails,statistics", mine=True).execute()
    items = mine.get("items") or []
    if not items:
        return []

    uploads_pl = items[0]["contentDetails"]["relatedPlaylists"]["uploads"]
    ch_stats = items[0].get("statistics", {})
    log_line(
        "ANALYST",
        f"Canal [{channel}] | Inscritos={ch_stats.get('subscriberCount', 0)} | "
        f"Views totais={ch_stats.get('viewCount', 0)} | Vídeos={ch_stats.get('videoCount', 0)}",
    )

    pl_resp = youtube.playlistItems().list(part="contentDetails", playlistId=uploads_pl, maxResults=30).execute()
    video_ids = [it["contentDetails"]["videoId"] for it in pl_resp.get("items", [])]

    # Garante inclusão de vídeos do histórico local caso algum esteja agendado
    history = load_history()
    for ep in history.get("episodes", []):
        vid = extract_video_id(ep.get("youtube_url"))
        if vid and vid not in video_ids:
            video_ids.append(vid)

    if not video_ids:
        return []

    stats_resp = youtube.videos().list(
        part="snippet,statistics,contentDetails,status",
        id=",".join(video_ids[:50]),
    ).execute()

    rows = []
    for v in stats_resp.get("items", []):
        st = v.get("statistics", {})
        views = int(st.get("viewCount", 0))
        likes = int(st.get("likeCount", 0))
        comments = int(st.get("commentCount", 0))
        eng_rate = round(((likes + comments * 2) / max(1, views)) * 100, 2) if views > 0 else 0.0
        rows.append(
            {
                "video_id": v["id"],
                "title": v["snippet"].get("title", ""),
                "published_at": v["snippet"].get("publishedAt", ""),
                "privacy": v.get("status", {}).get("privacyStatus", ""),
                "views": views,
                "likes": likes,
                "comments": comments,
                "engagement_pct": eng_rate,
            }
        )

    rows.sort(key=lambda r: (r["views"], r["engagement_pct"]), reverse=True)
    return rows


def run_analyst(channel: str = "pt-BR") -> dict:
    log_line("ANALYST", f"=== INICIANDO ANÁLISE DO CANAL [{channel}] ===")
    metrics = fetch_channel_metrics(channel)

    published = [m for m in metrics if m["views"] > 0]
    if not published:
        insights = {
            "channel": channel,
            "updated_at": datetime.datetime.now().isoformat(timespec="seconds"),
            "videos_analyzed": len(metrics),
            "published_with_views": 0,
            "winning_patterns": [
                "Gancho nos primeiros 2 segundos com número extremo (ex: 1 milhão, QI dobrando, 1 segundo)",
                "Escalada exponencial rápida (Dia 1 -> Dia 7 -> Dia 30)",
                "Pergunta provocativa no final para gerar comentários",
            ],
            "avoid_patterns": [
                "Introduções lentas ou saudações genéricas",
                "Falas longas demais sem corte de câmera",
            ],
            "next_week_directives": "Focar em Shorts dinâmicos de 48-60s com gancho numérico imediato e plot twist final.",
            "raw_metrics": metrics[:15],
        }
    else:
        prompt = f"""
Você é o Agente Analista de Crescimento de um canal viral de YouTube Shorts 2.5D ("E se...").
Analise as métricas reais dos vídeos publicados abaixo:
{json.dumps(published[:20], ensure_ascii=False, indent=2)}

Identifique padrões concretos que explicam quais títulos/temas tiveram mais views e engajamento, o que evitar e dê diretrizes práticas para o Agente Caçador de Tendências e o Agente Roteirista usarem na próxima semana.

Responda EXCLUSIVAMENTE em JSON válido:
{{
  "winning_patterns": ["padrão 1", "padrão 2", "padrão 3"],
  "avoid_patterns": ["evitar 1", "evitar 2"],
  "best_themes": ["tema 1", "tema 2"],
  "next_week_directives": "Resumo objetivo em 2-3 frases de como melhorar retenção, CTR e comentários nos próximos episódios."
}}
"""
        ai_out = call_gemini_json(prompt, temperature=0.4)
        insights = {
            "channel": channel,
            "updated_at": datetime.datetime.now().isoformat(timespec="seconds"),
            "videos_analyzed": len(metrics),
            "published_with_views": len(published),
            "winning_patterns": ai_out.get("winning_patterns", []),
            "avoid_patterns": ai_out.get("avoid_patterns", []),
            "best_themes": ai_out.get("best_themes", []),
            "next_week_directives": ai_out.get("next_week_directives", ""),
            "raw_metrics": metrics[:15],
        }

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    out_path = DATA_DIR / "analyst_insights.json"
    out_path.write_text(json.dumps(insights, indent=2, ensure_ascii=False), encoding="utf-8")
    log_line("ANALYST", f"Relatório salvo em {out_path.name} ({len(published)} vídeos com views analisados).")
    return insights


def main() -> int:
    parser = argparse.ArgumentParser(description="Agente Analista de Métricas do YouTube")
    parser.add_argument("--channel", default="pt-BR", choices=["pt-BR", "en-US"])
    args = parser.parse_args()
    run_analyst(args.channel)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
