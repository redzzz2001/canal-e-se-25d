#!/usr/bin/env python3
"""
Registra um vídeo recém-subido direto no dashboard_data.json (ZERO chamadas na API do YouTube
e ZERO créditos do Gemini!), deixando o vídeo imediatamente visível na fila do site com link e horário.
"""

from __future__ import annotations

import datetime
import json
from pathlib import Path

WORKSPACE_DIR = Path(__file__).resolve().parent.parent.parent
DASH_JSON = WORKSPACE_DIR / "dashboard" / "dashboard_data.json"


def register_video_in_dashboard(
    channel_key: str,
    video_id: str,
    title: str,
    duration_sec: int,
    publish_at: str | None = None,
    privacy: str = "private",
) -> bool:
    if not DASH_JSON.exists() or not video_id:
        return False
    try:
        data = json.loads(DASH_JSON.read_text(encoding="utf-8"))
        ch_obj = next((c for c in data.get("channels", []) if c.get("key") == channel_key), None)
        ch_name = ch_obj["name"] if ch_obj else channel_key
        ch_color = ch_obj.get("color", "#22d3ee") if ch_obj else "#22d3ee"

        now_utc = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        entry = {
            "id": video_id,
            "channel_key": channel_key,
            "channel_name": ch_name,
            "channel_color": ch_color,
            "title": title,
            "url": f"https://youtu.be/{video_id}",
            "thumbnail": f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg",
            "published_at": now_utc,
            "publish_at": publish_at,
            "privacy": privacy,
            "duration_sec": int(round(duration_sec)),
            "views": 0,
            "likes": 0,
            "comments": 0,
            "engagement_pct": 0.0,
        }

        # Atualiza all_videos sem duplicar
        all_v = [v for v in data.get("all_videos", []) if v.get("id") != video_id]
        all_v.append(entry)
        data["all_videos"] = all_v

        if ch_obj is not None:
            ch_v = [v for v in ch_obj.get("videos", []) if v.get("id") != video_id]
            ch_v.append(entry)
            ch_obj["videos"] = ch_v
            ch_obj["video_count"] = max(int(ch_obj.get("video_count", 0)), len(ch_v))

        data["totals"]["videos"] = sum(int(c.get("video_count", 0)) for c in data.get("channels", []))
        tz_br = datetime.timezone(datetime.timedelta(hours=-3))
        data["updated_at"] = datetime.datetime.now(tz_br).strftime("%d/%m/%Y %H:%M (Brasília)")
        DASH_JSON.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
        return True
    except Exception:
        return False
