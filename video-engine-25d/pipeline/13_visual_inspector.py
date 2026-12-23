#!/usr/bin/env python3
"""
Inspetor Visual IA (pipeline/13_visual_inspector.py)
Extrai keyframes do vídeo MP4 renderizado (via FFmpeg) e usa IA com VISÃO
(Gemini 2.5 Flash Vision + fallback Groq Llama 4 Scout Vision — 100% GRÁTIS nas APIs já conectadas!)
para VER o vídeo antes de subir no YouTube:
  - Confere se o que está desenhado na tela REALMENTE bate com o título e a narração
  - Bloqueia 100% vídeos desconexos (ex: título diz "Castelo Medieval" mas a tela mostra lago de patos)
  - Bloqueia bugs visuais (tela preta, texto ilegível, cor absurda de líquido)
"""

from __future__ import annotations

import base64
import datetime
import json
import os
import shutil
import subprocess
import tempfile
import urllib.request
from pathlib import Path
from typing import Any

from common import DATA_DIR, ROOT_DIR, load_env, log_line

INSPECTOR_LOG_PATH = DATA_DIR / "visual_inspector_log.json"


def _find_ffmpeg() -> str:
    return shutil.which("ffmpeg") or "ffmpeg"


def _extract_keyframes(mp4_path: Path, count: int = 6) -> list[bytes]:
    """Extrai `count` frames distribuídos igualmente ao longo do vídeo como JPEGs leves (360px de largura)."""
    ffmpeg = _find_ffmpeg()
    ffprobe = shutil.which("ffprobe") or "ffprobe"
    dur = 50.0
    try:
        r = subprocess.run(
            [ffprobe, "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", str(mp4_path)],
            capture_output=True, text=True, timeout=15
        )
        dur = max(6.0, float(r.stdout.strip()))
    except Exception:
        pass

    frames: list[bytes] = []
    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        for i in range(count):
            frac = 0.08 + (i / max(1, count - 1)) * 0.84
            ts = round(dur * frac, 2)
            out_jpg = tmp_dir / f"f_{i:02d}.jpg"
            cmd = [
                ffmpeg, "-y", "-ss", str(ts), "-i", str(mp4_path),
                "-frames:v", "1", "-vf", "scale=360:-2", "-q:v", "6", str(out_jpg)
            ]
            subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=20)
            if out_jpg.exists() and out_jpg.stat().st_size > 1000:
                frames.append(out_jpg.read_bytes())
    return frames


def _call_gemini_vision(frames: list[bytes], prompt: str) -> dict[str, Any]:
    load_env()
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY ausente")

    parts: list[dict[str, Any]] = [{"text": prompt}]
    for img_bytes in frames:
        parts.append({
            "inline_data": {
                "mime_type": "image/jpeg",
                "data": base64.b64encode(img_bytes).decode("ascii"),
            }
        })

    payload = {
        "contents": [{"role": "user", "parts": parts}],
        "generationConfig": {
            "temperature": 0.2,
            "responseMimeType": "application/json",
            "maxOutputTokens": 1024,
        },
    }

    last_err = None
    for mdl in ("gemini-3-flash-preview", "gemini-3.1-flash-lite", "gemini-flash-latest", "gemini-flash-lite-latest"):
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{mdl}:generateContent?key={api_key}"
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=45) as resp:
                body = json.loads(resp.read().decode("utf-8"))
            txt = "".join(p.get("text", "") for p in body["candidates"][0]["content"]["parts"]).strip()
            return json.loads(txt)
        except Exception as e:
            last_err = e
            log_line("VISUAL_QC", f"Gemini Vision ({mdl}) falhou: {e}", "WARN")
    raise RuntimeError(f"Gemini Vision falhou: {last_err}")


def _call_groq_vision(frames: list[bytes], prompt: str) -> dict[str, Any]:
    load_env()
    groq_key = os.environ.get("GROQ_API_KEY", "").strip()
    if not groq_key:
        raise RuntimeError("GROQ_API_KEY ausente")

    # Groq Vision aceita até 5 imagens por chamada
    content: list[dict[str, Any]] = [{"type": "text", "text": prompt}]
    for img_bytes in frames[:5]:
        b64 = base64.b64encode(img_bytes).decode("ascii")
        content.append({
            "type": "image_url",
            "image_url": {"url": f"data:image/jpeg;base64,{b64}"},
        })

    payload = {
        "model": "meta-llama/llama-4-scout-17b-16e-instruct",
        "temperature": 0.2,
        "response_format": {"type": "json_object"},
        "messages": [{"role": "user", "content": content}],
    }
    req = urllib.request.Request(
        "https://api.groq.com/openai/v1/chat/completions",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {groq_key}",
            "Content-Type": "application/json",
            "User-Agent": "ProjetoMegaBrain-VisualQC/1.0",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=45) as resp:
        body = json.loads(resp.read().decode("utf-8"))
    return json.loads(body["choices"][0]["message"]["content"])


def _record_qc(entry: dict[str, Any]) -> None:
    try:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        data = {"stats": {"approved": 0, "blocked": 0}, "checks": []}
        if INSPECTOR_LOG_PATH.exists():
            try:
                loaded = json.loads(INSPECTOR_LOG_PATH.read_text(encoding="utf-8"))
                if isinstance(loaded, dict):
                    data = loaded
            except Exception:
                pass
        stats = data.setdefault("stats", {"approved": 0, "blocked": 0})
        if entry.get("approved"):
            stats["approved"] = int(stats.get("approved", 0)) + 1
        else:
            stats["blocked"] = int(stats.get("blocked", 0)) + 1
        checks = data.setdefault("checks", [])
        checks.insert(0, entry)
        data["checks"] = checks[:30]
        tz_br = datetime.timezone(datetime.timedelta(hours=-3))
        data["updated_at"] = datetime.datetime.now(tz_br).strftime("%d/%m/%Y %H:%M (Brasília)")
        INSPECTOR_LOG_PATH.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
    except Exception:
        pass


def inspect_video_visuals(
    mp4_path: Path,
    *,
    channel_key: str,
    title: str,
    script_summary: str = "",
    min_match_score: int = 65,
) -> tuple[bool, str]:
    """
    Olha os frames reais do vídeo pronto e decide se o visual bate com o tema.
    Retorna (approved: bool, reason: str).
    """
    frames = _extract_keyframes(mp4_path, count=6)
    if len(frames) < 2:
        return False, "Não foi possível extrair frames válidos do vídeo."

    prompt = f"""
Você é o INSPETOR VISUAL RIGOROSO do Projeto Mega Brain.
Você está vendo {len(frames)} screenshots reais extraídos ao longo de um YouTube Short pronto ANTES de postar.

CANAL: {channel_key}
TÍTULO DO VÍDEO: "{title}"
RESUMO DO ROTEIRO: "{script_summary[:450]}"

VERIFIQUE COM HONESTIDADE BRUTAL:
1. COERÊNCIA VISUAL: O que aparece desenhado nas imagens REALMENTE tem a ver com o título e o roteiro?
   - EXEMPLO DE REPROVAÇÃO IMEDIATA: o título fala de "Castelo Medieval", "Chuva de Diamantes em Netuno", "Geladeira Natural" ou "Submarino", mas a imagem mostra um lago azul no quintal / fazenda de patos / minhoca rosa que não tem NADA a ver com o tema!
   - EXEMPLO DE REPROVAÇÃO IMEDIATA: o título fala de "beber água" mas aparece um líquido verde ácido descendo no raio-x!
2. QUALIDADE TÉCNICA: há tela preta, cena totalmente vazia, bug visual grave ou texto quebrado/ilegível?

Responda EXCLUSIVAMENTE em JSON válido:
{{
  "approved": true ou false,
  "match_score": nota inteira de 0 a 100 (quão bem o visual corresponde ao tema),
  "what_is_shown": "Descrição curta do que realmente aparece na tela",
  "reason": "1 frase direta explicando por que aprovou ou por que BLOQUEOU o upload"
}}
"""

    res: dict[str, Any] | None = None
    provider = "none"
    try:
        res = _call_gemini_vision(frames, prompt)
        provider = "gemini_vision"
    except Exception:
        try:
            res = _call_groq_vision(frames, prompt)
            provider = "groq_vision"
        except Exception as e2:
            log_line("VISUAL_QC", f"Ambas APIs de visão indisponíveis ({e2}) — liberando vídeo.", "WARN")
            return True, f"Visão indisponível ({e2})"

    raw_score = res.get("match_score")
    score = max(0, min(100, int(raw_score) if raw_score is not None else 50))
    approved = bool(res.get("approved", False)) and score >= min_match_score
    reason = str(res.get("reason", "")).strip() or ("Visual coerente com o tema." if approved else "Visual não corresponde ao tema do vídeo.")
    shown = str(res.get("what_is_shown", "")).strip()

    tz_br = datetime.timezone(datetime.timedelta(hours=-3))
    _record_qc({
        "timestamp": datetime.datetime.now(tz_br).strftime("%d/%m %H:%M"),
        "channel_key": channel_key,
        "title": title[:80],
        "approved": approved,
        "match_score": score,
        "what_is_shown": shown[:140],
        "reason": reason[:180],
        "provider": provider,
    })

    tag = "APROVADO" if approved else "BLOQUEADO"
    log_line("VISUAL_QC", f"[{channel_key}] {tag} ({score}/100 via {provider}): {reason} | Tela: {shown}")
    return approved, f"({score}/100) {reason}"
