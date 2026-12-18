#!/usr/bin/env python3
"""
Agente 3 — Engenheiro de Áudio & Auto-Sync (03_audio_and_sync.py)
1. Gera os áudios e `manifest.json` via:
   - `--tts elevenlabs` (usa scripts/generate_audio.py com sua ELEVENLABS_API_KEY)
   - `--tts edge` (100% gratuito via edge-tts, ótimo para rascunhos/testes sem gastar créditos)
2. Lê a duração REAL de cada MP3 no manifest.json e recalcula automaticamente:
   - `startTime` e `duration` de cada fala
   - `time` e `duration` dos `tracks` de animação
   - `camera` keyframes proporcionais à nova duração da cena
   - `duration` total de cada cena e `absoluteStart` no manifest.json
"""

from __future__ import annotations

import argparse
import asyncio
import json
import shutil
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import PROJECTS_DIR, ROOT_DIR, log_line


def apply_pitch_shift_ffmpeg(mp3_path: Path, pitch: float) -> None:
    if abs(pitch - 1.0) < 0.01 or shutil.which("ffmpeg") is None:
        return
    tmp = mp3_path.with_suffix(".pitched.mp3")
    cmd = [
        "ffmpeg", "-y", "-i", str(mp3_path),
        "-af", f"asetrate=44100*{pitch:.3f},aresample=44100,atempo={1.0 / pitch:.4f}",
        "-c:a", "libmp3lame", "-b:a", "128k", str(tmp),
    ]
    res = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    if res.returncode == 0 and tmp.exists():
        tmp.replace(mp3_path)


def probe_duration_seconds(audio_path: Path) -> float:
    if shutil.which("ffprobe") is None:
        return 0.0
    cmd = [
        "ffprobe", "-v", "error", "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1", str(audio_path),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    try:
        return round(float(res.stdout.strip()), 4)
    except Exception:
        return 0.0


async def _synth_edge_line(text: str, voice: str, out_mp3: Path) -> tuple[list[dict], float]:
    import edge_tts

    communicate = edge_tts.Communicate(text, voice, boundary="WordBoundary")
    words: list[dict] = []
    with out_mp3.open("wb") as f:
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                start = round(chunk["offset"] / 10_000_000, 4)
                dur = round(chunk["duration"] / 10_000_000, 4)
                words.append({"word": chunk["text"], "start": start, "end": round(start + dur, 4)})

    duration = probe_duration_seconds(out_mp3)
    if duration <= 0 and words:
        duration = words[-1]["end"]
    return words, round(duration, 4)


def generate_audio_edge(project: str, force: bool = False) -> None:
    try:
        import edge_tts  # noqa: F401
    except ImportError:
        log_line("AUDIO_SYNC", "Instalando edge-tts (TTS neural gratuito)...", "INFO")
        subprocess.check_call([sys.executable, "-m", "pip", "install", "-q", "edge-tts"])

    proj_dir = PROJECTS_DIR / project
    config = json.loads((proj_dir / "video.json").read_text(encoding="utf-8"))
    audio_dir = proj_dir / "audio"
    audio_dir.mkdir(parents=True, exist_ok=True)
    manifest_path = audio_dir / "manifest.json"

    cast_map = {c["id"]: c for c in config.get("cast", [])}
    narrator_edge = (config.get("narrator") or {}).get("edgeVoice") or "pt-BR-AntonioNeural"
    manifest = {"project": project, "dialogues": {}}

    scene_cursor = 0.0
    for sc in config.get("scenes", []):
        scene_id = sc.get("id", "scene")
        scene_dur = float(sc.get("duration", 5.0))
        entries = list(sc.get("narration", [])) + list(sc.get("dialogue", []))
        for dlg in entries:
            dlg_id = dlg["id"]
            char_id = dlg.get("characterId") or "narrator"
            text = dlg.get("text", "").strip()
            local_start = float(dlg.get("startTime", 0.0))
            member = cast_map.get(char_id, {})
            voice = narrator_edge if char_id == "narrator" else (member.get("edgeVoice") or narrator_edge)
            mp3_path = audio_dir / f"{dlg_id}.mp3"
            rel_file = f"/projects/{project}/audio/{dlg_id}.mp3"

            log_line("AUDIO_SYNC", f"[Edge-TTS] {dlg_id} ({char_id}, {voice})...")
            words, dur = asyncio.run(_synth_edge_line(text, voice, mp3_path))
            pitch = float(dlg.get("pitch") or member.get("pitch") or 1.0)
            if abs(pitch - 1.0) >= 0.01:
                apply_pitch_shift_ffmpeg(mp3_path, pitch)

            manifest["dialogues"][dlg_id] = {
                "id": dlg_id,
                "sceneId": scene_id,
                "characterId": char_id,
                "file": rel_file,
                "localStart": local_start,
                "absoluteStart": round(scene_cursor + local_start, 4),
                "duration": dur,
                "text": text,
                "words": words,
            }
        scene_cursor += scene_dur

    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    log_line("AUDIO_SYNC", f"Áudios Edge-TTS concluídos ({len(manifest['dialogues'])} faixas).")


def generate_audio_elevenlabs(project: str, force: bool = False) -> None:
    cmd = [sys.executable, str(ROOT_DIR / "scripts" / "generate_audio.py"), "--project", project]
    if force:
        cmd.append("--force")
    log_line("AUDIO_SYNC", f"Chamando ElevenLabs: {' '.join(cmd)}")
    res = subprocess.run(cmd, cwd=str(ROOT_DIR))
    if res.returncode != 0:
        raise RuntimeError(f"generate_audio.py falhou com código {res.returncode}")


def generate_audio_with_fallback(project: str, primary: str = "elevenlabs", fallback: str = "edge", force: bool = False) -> str:
    """Tenta gerar áudio com o TTS principal; se falhar (ex: sem créditos), cai automaticamente no fallback."""
    if primary == "edge":
        generate_audio_edge(project, force=force)
        return "edge"
    try:
        generate_audio_elevenlabs(project, force=force)
        return "elevenlabs"
    except Exception as e:
        log_line("AUDIO_SYNC", f"ElevenLabs falhou ({e}). Acionando fallback gratuito [{fallback}]...", "WARN")
        if fallback == "edge":
            generate_audio_edge(project, force=force)
            return "edge"
        raise


def sync_timings(project: str, gap_sec: float = 0.28, lead_in_pad: float = 0.25, tail_pad: float = 0.65) -> float:
    """Recalcula startTime, duration das cenas, tracks e câmera com base na duração real dos áudios."""
    proj_dir = PROJECTS_DIR / project
    video_path = proj_dir / "video.json"
    manifest_path = proj_dir / "audio" / "manifest.json"

    config = json.loads(video_path.read_text(encoding="utf-8"))
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    dialogues_meta = manifest.get("dialogues", {})

    scene_cursor = 0.0
    for sc in config.get("scenes", []):
        trans_in = float((sc.get("transitionIn") or {}).get("duration", 0.8))
        old_dur = max(1.0, float(sc.get("duration", 5.0)))
        t = round(trans_in + lead_in_pad, 3)

        dlg_times: dict[str, tuple[float, float]] = {}
        for dlg in sc.get("dialogue", []):
            dlg_id = dlg["id"]
            entry = dialogues_meta.get(dlg_id)
            real_dur = float(entry["duration"]) if entry and entry.get("duration") else float(dlg.get("duration", 3.0))
            dlg["startTime"] = round(t, 3)
            dlg["duration"] = round(real_dur, 3)
            dlg_times[dlg_id] = (dlg["startTime"], dlg["duration"])

            if entry is not None:
                entry["localStart"] = dlg["startTime"]
                entry["absoluteStart"] = round(scene_cursor + dlg["startTime"], 4)

            t += real_dur + gap_sec

        new_dur = round(max(4.5, t + tail_pad), 2)
        scale = new_dur / old_dur
        sc["duration"] = new_dur

        # Sincroniza tracks com os diálogos reais
        for tr in sc.get("tracks", []):
            did = tr.get("dialogueId")
            if did and did in dlg_times:
                tr["time"], tr["duration"] = dlg_times[did]
            else:
                tr["time"] = round(float(tr.get("time", 0.0)) * scale, 3)
                tr["duration"] = round(float(tr.get("duration", 1.0)) * scale, 3)

        # Escala keyframes de câmera proporcionalmente à duração real
        cams = sc.get("camera", [])
        for i, kf in enumerate(cams):
            if i == 0:
                kf["time"] = 0.0
            elif i == len(cams) - 1:
                kf["time"] = new_dur
            else:
                kf["time"] = round(float(kf.get("time", 0.0)) * scale, 2)

        scene_cursor += new_dur

    video_path.write_text(json.dumps(config, indent=2, ensure_ascii=False), encoding="utf-8")
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    log_line("AUDIO_SYNC", f"Auto-sync concluído! Duração total real do episódio: {scene_cursor:.2f}s")
    return scene_cursor


def main() -> int:
    parser = argparse.ArgumentParser(description="Agente de Áudio e Auto-Sync")
    parser.add_argument("--project", required=True, help="Slug do projeto em projects/")
    parser.add_argument("--tts", default="elevenlabs", choices=["elevenlabs", "edge"])
    parser.add_argument("--force", action="store_true")
    args = parser.parse_args()

    if args.tts == "edge":
        generate_audio_edge(args.project, force=args.force)
    else:
        generate_audio_elevenlabs(args.project, force=args.force)

    sync_timings(args.project)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
