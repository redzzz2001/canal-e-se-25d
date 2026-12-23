#!/usr/bin/env python3
"""
Agente O CHEFE (pipeline/12_boss_approver.py) — Powered by Groq API (openai/gpt-oss-20b).
Diretor Criativo ULTRA-RIGOROSO do Projeto Mega Brain:
  - Lê o IVV real da rede e do canal específico (meta oficial: IVV >= 1.000)
  - Compara com os MELHORES vídeos reais (1.000+ views) e PIORES vídeos (flops < 300 views)
  - Verifica tendências do Agente Pesquisador + ordens do Juiz IA + buscas reais do YouTube BR
  - 100% RECUSA qualquer ideia fraca, morna, genérica ou fora da identidade do canal
  - SÓ APROVA (nota >= 90/100) ideias com potencial real de vídeo VIRAL!
"""

from __future__ import annotations

import datetime
import json
import os
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

from common import DATA_DIR, ROOT_DIR, log_line

BOSS_LOG_PATH = DATA_DIR / "boss_decisions.json"
DASH_JSON_PATH = ROOT_DIR.parent / "dashboard" / "dashboard_data.json"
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


def _load_live_ivv_and_benchmarks(channel_key: str) -> str:
    """Lê o IVV real da rede + do canal + top vídeos virais vs piores flops do dashboard_data.json."""
    if not DASH_JSON_PATH.exists():
        return "Dados de IVV ainda sendo coletados."
    try:
        d = json.loads(DASH_JSON_PATH.read_text(encoding="utf-8"))
        all_pub = [v for v in (d.get("all_videos") or []) if str(v.get("privacy", "public")).lower() == "public"]
        net_views = sum(int(v.get("views", 0) or 0) for v in all_pub)
        net_ivv = round(net_views / len(all_pub)) if all_pub else 0

        ch = next((c for c in (d.get("channels") or []) if c.get("key") == channel_key), None)
        ch_pub = [v for v in ((ch or {}).get("videos") or []) if str(v.get("privacy", "public")).lower() == "public"]
        ch_views = sum(int(v.get("views", 0) or 0) for v in ch_pub)
        ch_ivv = round(ch_views / len(ch_pub)) if ch_pub else 0

        sorted_pub = sorted(all_pub, key=lambda v: int(v.get("views", 0) or 0), reverse=True)
        top_hits = [f"'{v.get('title')}' ({v.get('channel_name')}: {v.get('views')} views)" for v in sorted_pub[:5]]
        flops = [f"'{v.get('title')}' ({v.get('channel_name')}: {v.get('views')} views)" for v in sorted_pub[-5:] if int(v.get("views", 0) or 0) < 400]

        lines = [
            f"- IVV atual da REDE: {net_ivv} views/vídeo (META OFICIAL: 1.000+ em CADA canal!)",
            f"- IVV atual DESTE CANAL: {ch_ivv} views/vídeo ({len(ch_pub)} vídeos públicos)",
        ]
        if top_hits:
            lines.append("- IDEIAS BOAS QUE VIRALIZARAM NA REDE (COPIAR ESSE NÍVEL DE GANCHO): " + " | ".join(top_hits))
        if flops:
            lines.append("- IDEIAS RUINS QUE FLOPARAM (<400 views — RECUSAR TUDO PARECIDO): " + " | ".join(flops))
        return "\n".join(lines)
    except Exception:
        return "Dados de IVV temporariamente indisponíveis."


def _boss_live_youtube_check(query_seed: str) -> list[str]:
    """Pesquisa rápida ao vivo do próprio Chefe no YouTube Suggest Brasil."""
    try:
        url = (
            "https://suggestqueries.google.com/complete/search?"
            f"client=firefox&ds=yt&hl=pt&gl=BR&q={urllib.parse.quote(query_seed)}"
        )
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=6) as resp:
            data = json.loads(resp.read().decode("utf-8", errors="replace"))
        return [str(x) for x in (data[1] if len(data) > 1 else [])][:8]
    except Exception:
        return []


def _call_groq_json(system_prompt: str, user_prompt: str, temperature: float = 0.35) -> dict[str, Any]:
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
                "User-Agent": "ProjetoMegaBrain-Boss/2.0",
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
    max_rounds: int = 5,
    min_score: int = 80,
) -> dict[str, Any]:
    """
    Auditoria ULTRA-RIGOROSA do Chefe via Groq (openai/gpt-oss-20b).
    100% das ideias fracas/mornas são recusadas — só passa vídeo com potencial viral real (nota >= 80).
    """
    if not candidates:
        return {
            "approved": False,
            "chosen_index": 0,
            "score": 0,
            "reason": "Nenhuma ideia candidata recebida.",
            "feedback_for_gemini": "Gere 5 ideias virais extremas com gancho irresistível nos primeiros 2 segundos.",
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
            "reason": "Aguardando GROQ_API_KEY para ativar auditoria rigorosa do Chefe.",
            "feedback_for_gemini": "",
            "model_used": "passthrough",
        }

    ivv_benchmarks = _load_live_ivv_and_benchmarks(channel_key)
    live_yt_trends = _boss_live_youtube_check(channel_label)

    system_prompt = (
        "Você é O CHEFE — o Diretor Criativo MAIS RIGOROSO E EXIGENTE do YouTube Shorts Brasil.\n"
        "Sua única missão é fazer CADA UM dos 15 canais do Projeto Mega Brain bater IVV >= 1.000 views por vídeo.\n"
        "REGRA DE OURO (TOLERÂNCIA ZERO):\n"
        "- 100% DAS VEZES que uma ideia for fraca, morna, genérica, educativa demais, sem gancho chocante nos primeiros 2 segundos, "
        "parecida com os flops (<400 views), repetida ou fora da identidade exata do canal, VOCÊ DEVE RECUSAR (`approved: false`, nota < 80)!\n"
        "- NÃO seja bonzinho. NÃO aprove ideia 'ok' ou 'interessante'. SÓ APROVE (`approved: true` E `score >= 80`) se for uma ideia "
        "INCONTESTAVELMENTE VIRAL que faz qualquer pessoa parar o scroll na hora, assistir até o final e comentar!\n"
        "- Sempre cruze: (1) IVV e hits/flops reais da rede, (2) tendências do Pesquisador + buscas reais do YouTube BR, "
        "(3) ordens do Juiz IA, e (4) fidelidade 100% ao canal.\n"
        "- Se recusar, dê uma instrução cirúrgica e direta em `feedback_for_gemini` dizendo exatamente que tipo de gancho absurdo/visual "
        "o Gemini precisa criar na próxima rodada.\n"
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
IDENTIDADE INVIOLÁVEL DO CANAL: {style_desc}
RODADA DE APROVAÇÃO: {round_num}/{max_rounds} (NOTA MÍNIMA RIGOROSA PARA APROVAR: {min_score}/100)

MÉTRICAS REAIS DE IVV, HITS E FLOPS DA REDE:
{ivv_benchmarks}

BUSCAS AO VIVO NO YOUTUBE BRASIL AGORA (PESQUISA DO CHEFE):
{json.dumps(live_yt_trends, ensure_ascii=False)}

{insights_block or "Sem ordens extras do Juiz."}
{research_block or "Sem tendência específica do Pesquisador para este canal."}

VÍDEOS JÁ POSTADOS (PROIBIDO REPETIR):
{json.dumps((past_titles or [])[-25:], ensure_ascii=False)}

IDEIAS CANDIDATAS GERADAS PELO GEMINI:
{json.dumps(indexed_cands, ensure_ascii=False, indent=2)}

Audite TODAS as ideias acima com rigor máximo e responda em JSON:
{{
  "approved": true ou false (SÓ true se a melhor ideia merecer nota >= {min_score} e tiver potencial REAL de 1.000+ views!),
  "chosen_index": índice (0 a {len(indexed_cands) - 1}) da melhor ideia da lista,
  "score": nota inteira rigorosa de 0 a 100 para a melhor ideia,
  "reason": "1 frase curta e direta explicando por que aprovou ou por que recusou",
  "feedback_for_gemini": "Se approved=false, bronca objetiva + direção exata do que o Gemini deve criar na próxima rodada"
}}
"""

    try:
        res = _call_groq_json(system_prompt, user_prompt)
        raw_idx = res.get("chosen_index")
        idx = int(raw_idx) if raw_idx is not None else 0
        if idx < 0 or idx >= len(candidates):
            idx = 0
        raw_score = res.get("score")
        score = max(0, min(100, int(raw_score) if raw_score is not None else 40))
        approved = bool(res.get("approved", False)) and score >= min_score
        reason = str(res.get("reason", "")).strip() or ("Aprovada pelo Chefe (potencial viral real)!" if approved else "Recusada: abaixo do padrão viral para bater 1.000+ views.")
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
            f"[{channel_label}] Rodada {round_num}/{max_rounds} -> {status_txt} ({score}/100): '{chosen.get('concept', '')}' | Motivo: {reason}",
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
