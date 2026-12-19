#!/usr/bin/env python3
"""
Gatekeeper de Qualidade de Vídeo & Áudio (video_validator.py)
Valida qualquer MP4 via ffprobe ANTES do upload para o YouTube:
  - Arquivo existe e tem tamanho mínimo (> 100 KB)
  - Tem stream de vídeo vertical 9:16 (height > width)
  - Tem stream de áudio válido (não mudo/vazio)
  - Duração estrita dentro do padrão Shorts (10s <= duração <= max_duration_sec, padrão 120s)
"""

from __future__ import annotations

import json
import os
import shutil
import subprocess
from pathlib import Path


def find_ffprobe() -> str:
    path_env = os.environ.get("PATH", "")
    exe = "ffprobe.exe" if os.name == "nt" else "ffprobe"
    cands = []
    for entry in path_env.split(os.pathsep):
        p = Path(entry.strip().strip('"')) / exe
        if p.is_file():
            cands.append(str(p))
    cands.sort(key=lambda c: (1 if "Python" in c and "Scripts" in c else 0, c))
    return cands[0] if cands else (shutil.which("ffprobe") or "ffprobe")


def validate_audio_file(mp3_path: Path, min_bytes: int = 2048, min_sec: float = 0.25) -> tuple[bool, str]:
    if not mp3_path.exists():
        return False, f"Áudio ausente: {mp3_path.name}"
    if mp3_path.stat().st_size < min_bytes:
        return False, f"Áudio muito pequeno/corrompido ({mp3_path.stat().st_size} bytes): {mp3_path.name}"
    ffprobe = find_ffprobe()
    res = subprocess.run(
        [ffprobe, "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", str(mp3_path)],
        capture_output=True,
        text=True,
    )
    try:
        dur = float(res.stdout.strip())
    except Exception:
        return False, f"ffprobe não conseguiu ler duração do áudio: {mp3_path.name}"
    if dur < min_sec:
        return False, f"Áudio curto demais ({dur:.2f}s): {mp3_path.name}"
    return True, f"OK ({dur:.2f}s)"


def validate_short_mp4(mp4_path: Path, max_duration_sec: float = 120.0, require_vertical: bool = True) -> tuple[bool, str]:
    if not mp4_path.exists():
        return False, f"MP4 não encontrado: {mp4_path}"
    size_kb = mp4_path.stat().st_size / 1024
    if size_kb < 100:
        return False, f"MP4 corrompido ou vazio ({size_kb:.1f} KB)"

    ffprobe = find_ffprobe()
    res = subprocess.run(
        [ffprobe, "-v", "error", "-print_format", "json", "-show_format", "-show_streams", str(mp4_path)],
        capture_output=True,
        text=True,
    )
    if res.returncode != 0:
        return False, f"ffprobe falhou ao ler MP4: {res.stderr[:200]}"

    info = json.loads(res.stdout)
    streams = info.get("streams", [])
    v_streams = [s for s in streams if s.get("codec_type") == "video"]
    a_streams = [s for s in streams if s.get("codec_type") == "audio"]

    if not v_streams:
        return False, "MP4 não possui faixa de vídeo"
    if not a_streams:
        return False, "MP4 não possui faixa de áudio (vídeo mudo bloqueado)"

    w = int(v_streams[0].get("width", 0))
    h = int(v_streams[0].get("height", 0))
    if require_vertical and not (h > w and w >= 720):
        return False, f"Proporção fora do padrão vertical 9:16 ({w}x{h})"

    try:
        dur = float(info.get("format", {}).get("duration", 0))
    except Exception:
        dur = 0.0

    if dur < 10.0:
        return False, f"Vídeo curto demais ({dur:.1f}s)"
    if dur > max_duration_sec:
        return False, f"Duração ({dur:.1f}s) excede o limite estrito de Shorts ({max_duration_sec:.0f}s)"

    return True, f"OK ({w}x{h}, {dur:.1f}s, {size_kb / 1024:.1f} MB, áudio OK)"
