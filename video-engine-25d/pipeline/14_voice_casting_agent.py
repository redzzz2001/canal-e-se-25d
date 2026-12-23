#!/usr/bin/env python3
"""
Agente Diretor de Dublagem — EXCLUSIVO do canal "E se..." (pipeline/14_voice_casting_agent.py)
Lê todos os personagens que falam no roteiro (`video.json`), analisa:
  - Aparência (roupa, cabelo, acessório)
  - Gênero (masculino / feminino)
  - Idade / arquétipo (jovem, adulto, maduro, narrador, agente/vilão)
  - Falas reais no episódio
E escolhe automaticamente a voz ElevenLabs (`eleven_multilingual_v2`) mais perfeita e ÚNICA
para cada personagem antes de gerar os áudios!
"""

from __future__ import annotations

import datetime
import json
import os
import urllib.request
from pathlib import Path
from typing import Any

from common import DATA_DIR, PROJECTS_DIR, ROOT_DIR, call_gemini_json, log_line

CASTING_LOG_PATH = DATA_DIR / "voice_casting_log.json"

# Catálogo verificado de vozes ElevenLabs Multilingual v2 (todas suportam PT-BR!)
ELEVENLABS_VOICE_CATALOG: list[dict[str, str]] = [
    {"voice_id": "CstacWqMhJQlnfLPxRG4", "name": "Kaká", "gender": "male", "age": "jovem-adulto", "vibe": "brasileiro natural, energético, narrador viral carismático"},
    {"voice_id": "ErXwobaYiN019PkySvjV", "name": "Antoni", "gender": "male", "age": "jovem-adulto", "vibe": "simpático, expressivo, protagonista jovem (tipo Léo)"},
    {"voice_id": "yoZ06aMxZJJ28mfd3POQ", "name": "Sam", "gender": "male", "age": "jovem", "vibe": "descontraído, divertido, estilo melhor amigo (tipo Max)"},
    {"voice_id": "bIHbv24MWmeRgasZH58o", "name": "Will", "gender": "male", "age": "jovem", "vibe": "amigável, leve, animado"},
    {"voice_id": "TxGEqnHWrfWFTfGW9XjX", "name": "Josh", "gender": "male", "age": "jovem-adulto", "vibe": "dinâmico, rápido, estilo youtuber"},
    {"voice_id": "iP95p4xoKVk53GoZ742B", "name": "Chris", "gender": "male", "age": "adulto", "vibe": "casual, confiante, expressivo"},
    {"voice_id": "pNInz6obpgDQGcFmaJgB", "name": "Adam", "gender": "male", "age": "adulto", "vibe": "voz grave, forte, narrador épico"},
    {"voice_id": "onwK4e9ZLuTAKqWW03F9", "name": "Daniel", "gender": "male", "age": "adulto-serio", "vibe": "sério, profissional, agente secreto / cientista / âncora"},
    {"voice_id": "N2lVS1w4EtoT3dr4eOWO", "name": "Callum", "gender": "male", "age": "meia-idade", "vibe": "intenso, sombrio, antagonista / vilão / misterioso"},
    {"voice_id": "pqHfZKP75CvOlQylNhV4", "name": "Bill", "gender": "male", "age": "senior", "vibe": "mais velho, sábio, autoridade / chefe / avô"},
    {"voice_id": "EXAVITQu4vr4xnSDxMaL", "name": "Sarah", "gender": "female", "age": "jovem-adulta", "vibe": "clara, expressiva, protagonista feminina (tipo Sofia)"},
    {"voice_id": "cgSgspJ2msm6clMCkdW9", "name": "Jessica", "gender": "female", "age": "jovem", "vibe": "vibrante, energética, amiga animada"},
    {"voice_id": "21m00Tcm4TlvDq8ikWAM", "name": "Rachel", "gender": "female", "age": "jovem-adulta", "vibe": "natural, suave, calma"},
    {"voice_id": "pFZP5JQG7iQjIQuC4Bku", "name": "Lily", "gender": "female", "age": "adulta", "vibe": "firme, sofisticada, chefe / apresentadora"},
    {"voice_id": "XB0fDUnXU5powFXDhCwa", "name": "Charlotte", "gender": "female", "age": "adulta", "vibe": "dramática, misteriosa, antagonista feminina"},
]

VALID_VOICE_IDS = {v["voice_id"]: v for v in ELEVENLABS_VOICE_CATALOG}


def _get_groq_key() -> str:
    val = os.environ.get("GROQ_API_KEY", "").strip()
    if val:
        return val
    env_path = ROOT_DIR / ".env"
    if env_path.exists():
        for line in env_path.read_text(encoding="utf-8", errors="ignore").splitlines():
            line = line.strip()
            if line.startswith("GROQ_API_KEY="):
                return line.split("=", 1)[1].strip().strip('"').strip("'")
    return ""


def _call_casting_llm(prompt: str) -> dict[str, Any]:
    groq_key = _get_groq_key()
    if groq_key:
        for mdl in ("openai/gpt-oss-20b", "llama-3.3-70b-versatile"):
            try:
                payload = {
                    "model": mdl,
                    "temperature": 0.35,
                    "response_format": {"type": "json_object"},
                    "messages": [
                        {
                            "role": "system",
                            "content": (
                                "Você é o Diretor de Dublagem EXCLUSIVO do canal 'E se...'. "
                                "Escolha a voz ElevenLabs perfeita para cada personagem com base em aparência, gênero, idade e falas. "
                                "PROIBIDO repetir a mesma voz para dois personagens diferentes no mesmo vídeo. Responda só JSON válido."
                            ),
                        },
                        {"role": "user", "content": prompt},
                    ],
                }
                req = urllib.request.Request(
                    "https://api.groq.com/openai/v1/chat/completions",
                    data=json.dumps(payload).encode("utf-8"),
                    headers={
                        "Authorization": f"Bearer {groq_key}",
                        "Content-Type": "application/json",
                        "User-Agent": "ProjetoMegaBrain-VoiceCasting/1.0",
                    },
                    method="POST",
                )
                with urllib.request.urlopen(req, timeout=30) as resp:
                    body = json.loads(resp.read().decode("utf-8"))
                return json.loads(body["choices"][0]["message"]["content"])
            except Exception as err:
                log_line("VOICE_CAST", f"Groq ({mdl}) falhou: {err}", "WARN")

    return call_gemini_json(prompt, temperature=0.35)


def _record_casting(entry: dict[str, Any]) -> None:
    try:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        data = {"casts": []}
        if CASTING_LOG_PATH.exists():
            try:
                loaded = json.loads(CASTING_LOG_PATH.read_text(encoding="utf-8"))
                if isinstance(loaded, dict):
                    data = loaded
            except Exception:
                pass
        casts = data.setdefault("casts", [])
        casts.insert(0, entry)
        data["casts"] = casts[:20]
        tz_br = datetime.timezone(datetime.timedelta(hours=-3))
        data["updated_at"] = datetime.datetime.now(tz_br).strftime("%d/%m/%Y %H:%M (Brasília)")
        CASTING_LOG_PATH.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
    except Exception:
        pass


def cast_voices_for_ese(slug: str) -> dict[str, Any]:
    """
    Lê projects/<slug>/video.json, identifica TODOS os personagens que falam no vídeo
    e atribui a voz ElevenLabs ideal para cada um por aparência, gênero e idade.
    """
    video_path = PROJECTS_DIR / slug / "video.json"
    if not video_path.exists():
        return {}

    cfg = json.loads(video_path.read_text(encoding="utf-8"))
    assets_chars = (cfg.get("assets") or {}).get("characters") or {}
    cast_list = cfg.get("cast") or []
    cast_by_id = {c["id"]: c for c in cast_list if isinstance(c, dict) and c.get("id")}

    # Coleta TODOS os personagens que realmente falam neste episódio + amostras de fala
    lines_by_char: dict[str, list[str]] = {}
    for sc in cfg.get("scenes") or []:
        for dlg in list(sc.get("narration") or []) + list(sc.get("dialogue") or []):
            cid = dlg.get("characterId") or "narrator"
            txt = str(dlg.get("text", "")).strip()
            if txt:
                lines_by_char.setdefault(cid, []).append(txt)

    if not lines_by_char:
        return {}

    speakers_profile = []
    for cid, lines in lines_by_char.items():
        if cid == "narrator":
            speakers_profile.append({
                "characterId": "narrator",
                "name": "Narrador do 'E se...'",
                "gender": "male",
                "age": "jovem-adulto",
                "appearance": "narrador em off energético e curioso",
                "sample_lines": lines[:2],
            })
        else:
            c_obj = cast_by_id.get(cid) or {}
            a_obj = assets_chars.get(c_obj.get("assetId", ""), {})
            outfit = a_obj.get("outfit", "casual")
            age_guess = "adulto-serio" if outfit == "suit" else ("jovem" if outfit in ("tshirt", "hoodie", "dress") else "jovem-adulto")
            speakers_profile.append({
                "characterId": cid,
                "name": c_obj.get("name", cid),
                "gender": a_obj.get("gender", "male"),
                "age": age_guess,
                "appearance": f"cabelo={a_obj.get('hairStyle','?')}, roupa={outfit}, acessório={a_obj.get('accessory','nenhum')}, cor={a_obj.get('color','?')}",
                "sample_lines": lines[:2],
            })

    prompt = f"""
EPISÓDIO DO CANAL "E se...": "{(cfg.get('meta') or {}).get('title', slug)}"

PERSONAGENS QUE FALAM NESTE VÍDEO:
{json.dumps(speakers_profile, ensure_ascii=False, indent=2)}

CATÁLOGO DE VOZES ELEVENLABS DISPONÍVEIS (USE APENAS `voice_id` DESTA LISTA):
{json.dumps(ELEVENLABS_VOICE_CATALOG, ensure_ascii=False, indent=2)}

Escolha a melhor voz ElevenLabs para CADA `characterId` acima respeitando:
- Gênero exato (feminino -> voz female; masculino -> voz male)
- Idade e aparência (jovem de boné/moletom -> voz jovem; agente de terno/óculos escuros -> voz séria/madura; narrador -> voz dinâmica/carismática)
- NUNCA repita o mesmo `voice_id` para dois personagens diferentes neste vídeo!

Responda EXCLUSIVAMENTE em JSON:
{{
  "assignments": {{
    "<characterId>": {{
      "voice_id": "id_exato_do_catalogo",
      "stability": 0.45,
      "reason": "1 frase curta explicando por que essa voz combina com aparência/gênero/idade"
    }}
  }}
}}
"""
    try:
        res = _call_casting_llm(prompt)
        raw_assign = res.get("assignments") or {}
    except Exception as err:
        log_line("VOICE_CAST", f"Erro no agente de dublagem ({err}) — mantendo vozes padrão.", "WARN")
        return {}

    used_ids: set[str] = set()
    final_cast_summary = []

    for sp in speakers_profile:
        cid = sp["characterId"]
        pick = raw_assign.get(cid) or {}
        vid = str(pick.get("voice_id", "")).strip()
        if vid not in VALID_VOICE_IDS or vid in used_ids:
            # Escolhe fallback não-repetido do mesmo gênero
            want_g = sp["gender"]
            fallback = next((v["voice_id"] for v in ELEVENLABS_VOICE_CATALOG if v["gender"] == want_g and v["voice_id"] not in used_ids), ELEVENLABS_VOICE_CATALOG[0]["voice_id"])
            vid = fallback
        used_ids.add(vid)
        vinfo = VALID_VOICE_IDS[vid]
        stab = max(0.30, min(0.75, float(pick.get("stability", 0.48) or 0.48)))
        reason = str(pick.get("reason", "")).strip() or f"{vinfo['name']} ({vinfo['gender']}, {vinfo['age']})"

        if cid == "narrator":
            cfg.setdefault("narrator", {})["voiceId"] = vid
        elif cid in cast_by_id:
            cast_by_id[cid]["voiceId"] = vid

        # Atualiza também voiceSettings nas falas daquele personagem
        for sc in cfg.get("scenes") or []:
            for dlg in list(sc.get("narration") or []) + list(sc.get("dialogue") or []):
                if (dlg.get("characterId") or "narrator") == cid:
                    dlg.setdefault("voiceSettings", {})["stability"] = round(stab, 2)

        final_cast_summary.append({
            "character": sp["name"],
            "characterId": cid,
            "gender": sp["gender"],
            "voice_name": vinfo["name"],
            "voice_id": vid,
            "reason": reason[:140],
        })

    video_path.write_text(json.dumps(cfg, indent=2, ensure_ascii=False), encoding="utf-8")

    tz_br = datetime.timezone(datetime.timedelta(hours=-3))
    _record_casting({
        "timestamp": datetime.datetime.now(tz_br).strftime("%d/%m %H:%M"),
        "title": str((cfg.get("meta") or {}).get("title", slug))[:80],
        "slug": slug,
        "cast": final_cast_summary,
    })

    summary_str = " | ".join(f"{x['character']}->{x['voice_name']}" for x in final_cast_summary)
    log_line("VOICE_CAST", f"[E se...] Elenco ElevenLabs escalado ({len(final_cast_summary)} vozes): {summary_str}")
    return {"cast": final_cast_summary}
