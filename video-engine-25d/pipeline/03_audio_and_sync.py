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
import random
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import PROJECTS_DIR, ROOT_DIR, log_line


def apply_pitch_shift_ffmpeg(mp3_path: Path, pitch: float) -> None:
    """Desativado por padrão para preservar 100% a sincronia exata dos timestamps WordBoundary e evitar voz fina artificial."""
    return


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


_PT_BR_MALE_VOICES = [
    "pt-BR-AntonioNeural",
    "pt-BR-FabioNeural",
    "pt-BR-JulioNeural",
    "pt-BR-NicolauNeural",
    "pt-BR-ValerioNeural",
]
_PT_BR_FEMALE_VOICES = [
    "pt-BR-FranciscaNeural",
    "pt-BR-ThalitaMultilingualNeural",
    "pt-BR-BrendaNeural",
    "pt-BR-GiovannaNeural",
    "pt-BR-LeticiaNeural",
]
_EN_US_VOICES = [
    "en-US-AndrewNeural",
    "en-US-GuyNeural",
    "en-US-AriaNeural",
]


def _fallback_voices_for(voice: str) -> list[str]:
    v_low = (voice or "").lower()
    if v_low.startswith("en-"):
        pool = list(_EN_US_VOICES)
    elif any(fem in v_low for fem in ("francisca", "thalita", "brenda", "elza", "giovanna", "leila", "leticia", "manuela", "yara")):
        pool = list(_PT_BR_FEMALE_VOICES)
    else:
        pool = list(_PT_BR_MALE_VOICES)
    ordered = [voice] + [v for v in pool if v != voice]
    return ordered


def _estimate_word_timings(text: str, duration: float) -> list[dict]:
    tokens = [w for w in re.findall(r"\S+", text.strip()) if w]
    if not tokens or duration <= 0:
        return []
    weights = [max(1, len(re.sub(r"[^\wÀ-ÿ]", "", t))) for t in tokens]
    total_w = float(sum(weights))
    cursor = 0.0
    words: list[dict] = []
    for tok, w in zip(tokens, weights):
        seg = duration * (w / total_w)
        start = round(cursor, 4)
        end = round(min(duration, cursor + seg), 4)
        words.append({"word": tok, "start": start, "end": end})
        cursor += seg
    return words


def _synth_gtts_fallback(text: str, voice: str, out_mp3: Path, rate: str = "+0%") -> tuple[list[dict], float]:
    """Fallback HTTP 100% gratuito via gTTS caso o Edge-TTS bloqueie o IP/conexão."""
    try:
        from gtts import gTTS
    except ImportError:
        log_line("AUDIO_SYNC", "Instalando gTTS (fallback emergencial HTTP)...", "WARN")
        subprocess.check_call([sys.executable, "-m", "pip", "install", "-q", "gTTS"])
        from gtts import gTTS

    lang = "en" if (voice or "").lower().startswith("en-") else "pt"
    tld = "com" if lang == "en" else "com.br"
    raw_mp3 = out_mp3.with_suffix(".gtts_raw.mp3")
    gTTS(text=text, lang=lang, tld=tld, slow=False).save(str(raw_mp3))

    # Ajusta velocidade se rate="+18%" usando ffmpeg atempo
    speed = 1.0
    m = re.match(r"([+-]?\d+)%", (rate or "+0%").strip())
    if m:
        speed = max(0.75, min(1.5, 1.0 + int(m.group(1)) / 100.0))

    if abs(speed - 1.0) >= 0.02 and shutil.which("ffmpeg"):
        res = subprocess.run(
            ["ffmpeg", "-y", "-i", str(raw_mp3), "-filter:a", f"atempo={speed:.2f}", "-vn", str(out_mp3)],
            capture_output=True, text=True,
        )
        if res.returncode == 0 and out_mp3.exists() and out_mp3.stat().st_size > 1024:
            raw_mp3.unlink(missing_ok=True)
        else:
            raw_mp3.replace(out_mp3)
    else:
        raw_mp3.replace(out_mp3)

    duration = probe_duration_seconds(out_mp3)
    if duration <= 0:
        duration = max(1.2, len(text.split()) * 0.36)
    words = _estimate_word_timings(text, duration)
    log_line("AUDIO_SYNC", f"[gTTS-Fallback] Áudio gerado com sucesso ({duration:.2f}s, {len(words)} palavras).", "WARN")
    return words, round(duration, 4)


async def _synth_edge_once(text: str, voice: str, out_mp3: Path, rate: str = "+0%") -> tuple[list[dict], float]:
    import edge_tts

    communicate = edge_tts.Communicate(text, voice, rate=rate, boundary="WordBoundary")
    words: list[dict] = []
    with out_mp3.open("wb") as f:
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                start = round(chunk["offset"] / 10_000_000, 4)
                dur = round(chunk["duration"] / 10_000_000, 4)
                words.append({"word": chunk["text"], "start": start, "end": round(start + dur, 4)})

    if not out_mp3.exists() or out_mp3.stat().st_size < 512:
        raise RuntimeError("Edge-TTS retornou arquivo vazio")

    duration = probe_duration_seconds(out_mp3)
    if duration <= 0 and words:
        duration = words[-1]["end"]
    if duration <= 0:
        raise RuntimeError("Edge-TTS retornou duração 0s")
    if not words:
        words = _estimate_word_timings(text, duration)
    return words, round(duration, 4)


async def _synth_edge_line(text: str, voice: str, out_mp3: Path, rate: str = "+0%") -> tuple[list[dict], float]:
    candidates = _fallback_voices_for(voice)
    delays = [2.0, 4.5, 8.0, 12.0, 16.0]
    last_err: Exception | None = None

    for attempt in range(5):
        use_voice = candidates[0] if attempt < 2 else candidates[min(attempt - 1, len(candidates) - 1)]
        try:
            return await asyncio.wait_for(_synth_edge_once(text, use_voice, out_mp3, rate=rate), timeout=35.0)
        except Exception as e:
            last_err = e
            wait_s = delays[attempt] + random.uniform(0.3, 1.5)
            log_line(
                "AUDIO_SYNC",
                f"[Edge-TTS] Tentativa {attempt + 1}/5 ({use_voice}) falhou: {type(e).__name__}. Aguardando {wait_s:.1f}s...",
                "WARN",
            )
            await asyncio.sleep(wait_s)

    log_line("AUDIO_SYNC", f"[Edge-TTS] Todas as 5 tentativas falharam ({last_err}). Usando fallback HTTP gTTS...", "WARN")
    return _synth_gtts_fallback(text, voice, out_mp3, rate=rate)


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

            tts_rate = "+18%" if config.get("meta", {}).get("subtitleStyle") == "patos_viral" else "+0%"
            log_line("AUDIO_SYNC", f"[Edge-TTS] {dlg_id} ({char_id}, {voice}, rate={tts_rate})...")
            words, dur = asyncio.run(_synth_edge_line(text, voice, mp3_path, rate=tts_rate))
            time.sleep(0.35)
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
        trans_in = float((sc.get("transitionIn") or {}).get("duration", 0.0))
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
