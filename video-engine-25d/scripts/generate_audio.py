#!/usr/bin/env python3
"""
Gera áudios MP3 e manifest.json com timestamps palavra por palavra
usando a API da ElevenLabs (/v1/text-to-speech/{voice_id}/with-timestamps).

Uso:
    python scripts/generate_audio.py --project demo
    python scripts/generate_audio.py --project demo --force
"""

import argparse
import base64
import json
import os
import shutil
import subprocess
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent


def load_env_file(env_path: Path) -> None:
    """Carrega variáveis de .env sem depender obrigatoriamente de python-dotenv."""
    if not env_path.exists():
        return
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


def alignment_to_words(alignment: dict) -> list[dict]:
    """Converte o alinhamento caractere-a-caractere da ElevenLabs em palavras com start/end."""
    chars = alignment.get("characters") or []
    starts = alignment.get("character_start_times_seconds") or []
    ends = alignment.get("character_end_times_seconds") or []

    words = []
    cur_chars = []
    cur_start = None
    cur_end = None

    for ch, st, en in zip(chars, starts, ends):
        if ch.isspace():
            if cur_chars:
                words.append(
                    {
                        "word": "".join(cur_chars),
                        "start": round(float(cur_start), 4),
                        "end": round(float(cur_end), 4),
                    }
                )
                cur_chars = []
                cur_start = None
                cur_end = None
        else:
            if cur_start is None:
                cur_start = st
            cur_chars.append(ch)
            cur_end = en

    if cur_chars:
        words.append(
            {
                "word": "".join(cur_chars),
                "start": round(float(cur_start), 4),
                "end": round(float(cur_end), 4),
            }
        )

    return words


def synthesize_with_timestamps(
    api_key: str,
    voice_id: str,
    text: str,
    voice_settings: dict,
    model_id: str,
) -> tuple[bytes, list[dict], float]:
    """Chama ElevenLabs /with-timestamps e retorna (audio_mp3_bytes, words, duration_sec)."""
    url = f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}/with-timestamps"
    payload = {
        "text": text,
        "model_id": model_id,
        "voice_settings": {
            "stability": voice_settings.get("stability", 0.5),
            "similarity_boost": voice_settings.get("similarity_boost", 0.75),
        },
    }

    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "xi-api-key": api_key,
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Erro HTTP {e.code} na ElevenLabs: {body}") from e

    audio_b64 = data.get("audio_base64")
    if not audio_b64:
        raise RuntimeError("Resposta da ElevenLabs não contém audio_base64.")

    audio_bytes = base64.b64decode(audio_b64)
    alignment = data.get("alignment") or data.get("normalized_alignment") or {}
    words = alignment_to_words(alignment)

    char_ends = alignment.get("character_end_times_seconds") or []
    duration = float(char_ends[-1]) if char_ends else (words[-1]["end"] if words else 0.0)
    return audio_bytes, words, round(duration, 4)


def apply_pitch_shift(mp3_path: Path, pitch: float) -> None:
    """Aplica pitch-shift limpo (ex: 1.28 para voz infantil) preservando a duração exata."""
    if abs(pitch - 1.0) < 0.01 or shutil.which("ffmpeg") is None:
        return
    tmp_path = mp3_path.with_suffix(".pitched.mp3")
    cmd = [
        "ffmpeg",
        "-y",
        "-i",
        str(mp3_path),
        "-af",
        f"rubberband=pitch={pitch:.3f}:tempo=1.0",
        "-c:a",
        "libmp3lame",
        "-b:a",
        "128k",
        str(tmp_path),
    ]
    res = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    if res.returncode == 0 and tmp_path.exists():
        tmp_path.replace(mp3_path)
    else:
        # Fallback asetrate + atempo if rubberband is unavailable
        fallback_cmd = [
            "ffmpeg",
            "-y",
            "-i",
            str(mp3_path),
            "-af",
            f"asetrate=44100*{pitch:.3f},aresample=44100,atempo={1.0/pitch:.4f}",
            "-c:a",
            "libmp3lame",
            "-b:a",
            "128k",
            str(tmp_path),
        ]
        res2 = subprocess.run(fallback_cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        if res2.returncode == 0 and tmp_path.exists():
            tmp_path.replace(mp3_path)


def main() -> int:
    parser = argparse.ArgumentParser(description="Gera falas via ElevenLabs API com timestamps.")
    parser.add_argument("--project", default="demo", help="Nome da pasta em projects/ (padrão: demo)")
    parser.add_argument("--force", action="store_true", help="Regera arquivos MP3 já existentes")
    args = parser.parse_args()

    load_env_file(ROOT_DIR / ".env")
    api_key = os.environ.get("ELEVENLABS_API_KEY", "").strip()
    model_id = os.environ.get("ELEVENLABS_MODEL_ID", "eleven_multilingual_v2").strip()

    if not api_key or api_key == "sua_chave_aqui":
        print("[ERRO] Defina ELEVENLABS_API_KEY no arquivo .env antes de executar.", file=sys.stderr)
        return 1

    project_dir = ROOT_DIR / "projects" / args.project
    video_json_path = project_dir / "video.json"
    audio_dir = project_dir / "audio"
    audio_dir.mkdir(parents=True, exist_ok=True)
    manifest_path = audio_dir / "manifest.json"

    if not video_json_path.exists():
        print(f"[ERRO] Arquivo não encontrado: {video_json_path}", file=sys.stderr)
        return 1

    config = json.loads(video_json_path.read_text(encoding="utf-8"))
    cast_map = {c["id"]: c for c in config.get("cast", [])}
    narrator_voice_id = (config.get("narrator") or {}).get("voiceId")

    existing_manifest = {}
    if manifest_path.exists():
        try:
            existing_manifest = json.loads(manifest_path.read_text(encoding="utf-8")).get("dialogues", {})
        except Exception:
            existing_manifest = {}

    manifest = {"project": args.project, "dialogues": {}}

    scene_cursor = 0.0
    generated_count = 0

    for scene in config.get("scenes", []):
        scene_id = scene.get("id", "scene")
        scene_duration = float(scene.get("duration", 5.0))

        entries = list(scene.get("narration", [])) + list(scene.get("dialogue", []))
        for dlg in entries:
            dlg_id = dlg["id"]
            char_id = dlg.get("characterId") or "narrator"
            text = dlg.get("text", "").strip()
            local_start = float(dlg.get("startTime", 0.0))
            abs_start = round(scene_cursor + local_start, 4)

            member = cast_map.get(char_id, {})
            if char_id == "narrator":
                voice_id = dlg.get("voiceId") or narrator_voice_id
            else:
                voice_id = dlg.get("voiceId") or member.get("voiceId") or narrator_voice_id

            if not voice_id:
                print(f"[AVISO] Sem voiceId para {dlg_id} ({char_id}), pulando.")
                continue

            mp3_path = audio_dir / f"{dlg_id}.mp3"
            rel_file = f"/projects/{args.project}/audio/{dlg_id}.mp3"

            if mp3_path.exists() and not args.force and dlg_id in existing_manifest:
                print(f"[CACHE] {dlg_id}.mp3 já existe (use --force para regerar).")
                entry = existing_manifest[dlg_id]
                entry["absoluteStart"] = abs_start
                entry["localStart"] = local_start
                entry["sceneId"] = scene_id
                manifest["dialogues"][dlg_id] = entry
                continue

            print(f"[TTS] Gerando {dlg_id} ({char_id}, voice={voice_id})...")
            audio_bytes, words, duration = synthesize_with_timestamps(
                api_key=api_key,
                voice_id=voice_id,
                text=text,
                voice_settings=dlg.get("voiceSettings") or {},
                model_id=model_id,
            )

            mp3_path.write_bytes(audio_bytes)
            pitch = float(dlg.get("pitch") or member.get("pitch") or 1.0)
            if abs(pitch - 1.0) >= 0.01:
                apply_pitch_shift(mp3_path, pitch)

            manifest["dialogues"][dlg_id] = {
                "id": dlg_id,
                "sceneId": scene_id,
                "characterId": char_id,
                "file": rel_file,
                "localStart": local_start,
                "absoluteStart": abs_start,
                "duration": duration,
                "text": text,
                "words": words,
            }
            generated_count += 1
            print(f"      -> Salvo {mp3_path.name} ({duration:.2f}s, {len(words)} palavras)")

        scene_cursor += scene_duration

    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"\n[OK] Manifest salvo em: {manifest_path} ({generated_count} novo(s) áudio(s)).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
