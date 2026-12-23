#!/usr/bin/env python3
"""
Agente O CHEFE (pipeline/12_boss_approver.py) — Powered by Groq API (Llama 3.3 70B).
Revisa TODAS as ideias geradas pelo Gemini ANTES de produzir qualquer vídeo:
  - Verifica aderência à identidade inviolável do canal
  - Cobra uso real das tendências do Agente Pesquisador + ordens do Juiz IA
  - Avalia potencial de retenção (meta oficial: IVV >= 1.000 views/vídeo)
  - Aprova a ideia favorita (score >= 82) OU recusa com feedback pro Gemini gerar novas ideias!
"""

from __future__ import annotations

import datetime
import json
import os
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

from common import DATA_DIR, ROOT_DIR, log_line

BOSS_LOG_PATH = DATA_DIR / "boss_decisions.json"
GROQ_MODELS = [
    "openai/gpt-oss-20b",
    "llama-3.3-70b-versatile",
    "llama-3.1-8b-instant",
]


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


def _call_groq_json(system_prompt: str, user_prompt: str, temperature: float = 0.45) -> dict[str, Any]:
    api_key = _get_groq_key()
    if not api_key:
        raise RuntimeError("GROQ_API_KEY não configurada.")

    last_err: Exception | None = None
    for model in GROQ_MODELS:
        payload = {
            "model": model,
            "temperature": temperature,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }
        req = urllib.request.Request(
            "https://api.groq.com/openai/v1/chat/completions",
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
                "User-Agent": "ProjetoMegaBrain-Boss/1.0",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                body = json.loads(resp.read().decode("utf-8"))
            content = body["choices"][0]["message"]["content"]
            return json.loads(content)
        except Exception as err:
            last_err = err
            log_line("CHEFE_GROQ", f"Modelo {model} falhou ({err}), tentando fallback...", "WARN")

    raise RuntimeError(f"Todas as tentativas na API do Groq falharam: {last_err}")


def _record_decision(entry: dict[str, Any]) -> None:
    try:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        data = {"stats": {"approved": 0, "rejected": 0}, "decisions": []}
        if BOSS_LOG_PATH.exists():
            try:
                loaded = json.loads(BOSS_LOG_PATH.read_text(encoding="utf-8"))
                if isinstance(loaded, dict):
                    data = loaded
            except Exception:
                pass

        stats = data.setdefault("stats", {"approved": 0, "rejected": 0})
        if entry.get("approved"):
            stats["approved"] = int(stats.get("approved", 0)) + 1
        else:
            stats["rejected"] = int(stats.get("rejected", 0)) + 1

        decisions = data.setdefault("decisions", [])
        decisions.insert(0, entry)
        data["decisions"] = decisions[:40]
        tz_br = datetime.timezone(datetime.timedelta(hours=-3))
        data["updated_at"] = datetime.datetime.now(tz_br).strftime("%d/%m/%Y %H:%M (Brasília)")
        BOSS_LOG_PATH.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
    except Exception as err:
        log_line("CHEFE_GROQ", f"Aviso ao salvar boss_decisions.json: {err}", "WARN")


def review_ideas_with_boss(
    *,
    channel_key: str,
    channel_label: str,
    style: str,
    style_desc: str,
    candidates: list[dict[str, Any]],
    research_block: str = "",
    insights_block: str = "",
    past_titles: list[str] | None = None,
    round_num: int = 1,
    min_score: int = 82,
) -> dict[str, Any]:
    """
    Avalia a leva de ideias geradas pelo Gemini usando a API do Groq.
    Retorna:
      {
        "approved": bool,
        "chosen_index": int,
        "score": int,
        "reason": str,
        "feedback_for_gemini": str,
        "model_used": "groq" | "passthrough"
      }
    """
    if not candidates:
        return {
            "approved": False,
            "chosen_index": 0,
            "score": 0,
            "reason": "Nenhuma ideia candidata recebida.",
            "feedback_for_gemini": "Gere 5 ideias fortes e originais para este canal.",
            "model_used": "passthrough",
        }

    api_key = _get_groq_key()
    if not api_key:
        log_line(
            "CHEFE_GROQ",
            f"[{channel_label}] GROQ_API_KEY ausente — aprovando ideia do Gemini em modo passthrough.",
            "WARN",
        )
        return {
            "approved": True,
            "chosen_index": 0,
            "score": int(candidates[0].get("viral_score", 85) or 85),
            "reason": "Aguardando GROQ_API_KEY para ativar auditoria do Chefe.",
            "feedback_for_gemini": "",
            "model_used": "passthrough",
        }

    system_prompt = (
        "Você é O CHEFE (Diretor Criativo Supremo) do Projeto Mega Brain — uma rede de 15 canais "
        "brasileiros de YouTube Shorts animados cuja META OFICIAL é bater IVV >= 1.000 views por vídeo em CADA canal.\n"
        "Seu trabalho é ser RIGOROSO, DIRETO e EXIGENTE: você analisa as ideias que o Gemini propôs e escolhe "
        "APENAS se existir uma ideia REALMENTE viral, fiel ao canal, com gancho impossível de pular nos primeiros 2 segundos.\n"
        "SE NENHUMA ideia for digna de 1.000+ views (ou se fugir da identidade do canal, repetir vídeo antigo, "
        "ou ignorar as ordens do Juiz/Pesquisador), RECUSA (approved: false) e dá uma bronca curta e prática dizendo "
        "EXATAMENTE o que o Gemini precisa melhorar na próxima rodada.\n"
        "Responda EXCLUSIVAMENTE em JSON válido."
    )

    indexed_cands = [
        {
            "index": i,
            "concept": c.get("concept", ""),
            "hook": c.get("hook", ""),
            "escalation_arc": c.get("escalation_arc", []),
            "why_viral": c.get("why_viral", ""),
        }
        for i, c in enumerate(candidates)
    ]

    user_prompt = f"""
CANAL: {channel_label} (key={channel_key} | style={style})
IDENTIDADE DO CANAL: {style_desc}
RODADA DE APROVAÇÃO: {round_num}/3 (Nota mínima para aprovar: {min_score}/100)

{insights_block or "Sem ordens extras do Juiz."}
{research_block or "Sem tendência específica do Pesquisador para este canal."}

VÍDEOS JÁ POSTADOS (PROIBIDO REPETIR):
{json.dumps((past_titles or [])[-20:], ensure_ascii=False)}

IDEIAS CANDIDATAS GERADAS PELO GEMINI:
{json.dumps(indexed_cands, ensure_ascii=False, indent=2)}

Avalie TODAS as ideias acima e responda em JSON:
{{
  "approved": true ou false,
  "chosen_index": índice (0 a {len(indexed_cands) - 1}) da melhor ideia da lista,
  "score": nota inteira de 0 a 100 para a melhor ideia,
  "reason": "1 frase curta explicando por que você aprovou ou recusou",
  "feedback_for_gemini": "Se approved=false, instrução objetiva do que o Gemini deve criar na próxima rodada"
}}
"""

    try:
        res = _call_groq_json(system_prompt, user_prompt)
        idx = int(res.get("chosen_index", 0))
        if idx < 0 or idx >= len(candidates):
            idx = 0
        score = max(0, min(100, int(res.get("score", 75))))
        approved = bool(res.get("approved", False)) and score >= min_score
        reason = str(res.get("reason", "")).strip() or ("Ideia aprovada pelo Chefe!" if approved else "Ideia fraca para bater 1.000 views.")
        feedback = str(res.get("feedback_for_gemini", "")).strip()

        chosen = candidates[idx]
        tz_br = datetime.timezone(datetime.timedelta(hours=-3))
        _record_decision({
            "timestamp": datetime.datetime.now(tz_br).strftime("%d/%m %H:%M"),
            "channel_key": channel_key,
            "channel_name": channel_label,
            "round": round_num,
            "approved": approved,
            "score": score,
            "concept": str(chosen.get("concept", ""))[:90],
            "hook": str(chosen.get("hook", ""))[:120],
            "reason": reason[:180],
            "feedback": feedback[:160] if not approved else "",
        })

        status_txt = "APROVADA" if approved else "RECUSADA"
        log_line(
            "CHEFE_GROQ",
            f"[{channel_label}] Rodada {round_num} -> {status_txt} ({score}/100): '{chosen.get('concept', '')}' | Motivo: {reason}",
        )
        return {
            "approved": approved,
            "chosen_index": idx,
            "score": score,
            "reason": reason,
            "feedback_for_gemini": feedback,
            "model_used": "groq",
        }
    except Exception as err:
        log_line("CHEFE_GROQ", f"[{channel_label}] Erro ao consultar Groq ({err}) — aprovando fallback.", "WARN")
        return {
            "approved": True,
            "chosen_index": 0,
            "score": int(candidates[0].get("viral_score", 85) or 85),
            "reason": f"Fallback automático (Groq indisponível: {err})",
            "feedback_for_gemini": "",
            "model_used": "fallback",
        }
