#!/usr/bin/env python3
"""
Agente 11 — Pesquisador Diário de Tendências (11_researcher_agent.py)
Roda todo dia às 08:00 BRT (antes da fábrica diária das 08:30) para:
  1. Coletar tendências REAIS do dia no Brasil (Google Trends BR RSS + YouTube Suggest + Reddit Brasil)
  2. Filtrar ruído (política partidária, notícias trágicas pesadas, temas proibidos)
  3. Adaptar as tendências mais quentes para CADA UM dos 6 canais do Projeto Mega Brain
     MANTENDO 100% A ESSÊNCIA E O FORMATO ORIGINAL DE CADA CANAL!
  4. Gravar `video-engine-25d/data/daily_research.json`, consumido automaticamente por
     `01_trend_scout.py` e `reddit-engine/reddit_factory.py`.
"""

from __future__ import annotations

import datetime
import json
import sys
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any

PIPE_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(PIPE_DIR))
from common import DATA_DIR, call_gemini_json, load_history, log_line  # noqa: E402

RESEARCH_FILE = DATA_DIR / "daily_research.json"

CHANNEL_ESSENCES = {
    "pt-BR": {
        "name": "E se...",
        "style": "what_if",
        "essence": "Hipóteses malucas com escalada de dinheiro, poder ou tempo ('E se cada X valesse Y reais?'). Nunca virar jornal; transforme a tendência em um dilema hipotético viciante.",
    },
    "pt-BR-corpo": {
        "name": "CORPO EXPLICADO",
        "style": "body_science",
        "essence": "Curiosidade biológica/corpo humano em linha do tempo ('Hora 1... Hora 12... Dia 3...') com visualização interna/Raio-X. Adapte tendências de saúde, bebidas, clima, sono ou treino.",
    },
    "pt-BR-sobreviver": {
        "name": "Manual Do Perigo",
        "style": "survival",
        "essence": "Sobrevivência prática passo a passo ('O que fazer se... / NÃO faça isso!'). Adapte tendências de clima extremo, viagens, acidentes comuns ou perigos cotidianos.",
    },
    "pt-BR-negocios": {
        "name": "MUNDO NO QUINTAL",
        "style": "backyard_diy",
        "essence": "Diorama 3D em corte transversal com Feijãozinho 3D focado em DIY, ecossistemas, fazendas no quintal, piscinas naturais, aquaponia, poços e abrigos.",
    },
    "pt-BR-animal": {
        "name": "ANIMAIS EXPLICADOS",
        "style": "animal_science",
        "essence": "Curiosidades incríveis por dentro de pets (gatos, cachorros) e animais extremos em corte 3D e Raio-X.",
    },
    "pt-BR-historia": {
        "name": "HISTÓRIAS BIZARRAS",
        "style": "weird_history",
        "essence": "Castelos, armaduras, pirâmides, medicina antiga e invenções bizarras da história explicadas por dentro em corte 3D.",
    },
    "pt-BR-espaco": {
        "name": "UNIVERSO EXPLICADO",
        "style": "space_science",
        "essence": "Planetas, foguetes, buracos negros, galáxias e estações espaciais abertos por dentro em corte 3D.",
    },
    "pt-BR-real": {
        "name": "MENTE EXPLICADA",
        "style": "mind_science",
        "essence": "Sono, sonhos, paralisia do sono, déjà vu, ilusões e truques bizarros do cérebro humano em corte 3D e Raio-X.",
    },
    "pt-BR-batalha": {
        "name": "QUEM VENCE?",
        "style": "battle",
        "essence": "Batalhas hipotéticas épicas de animais e física extrema ('100 humanos vs 1 gorila', 'tubarão vs crocodilo').",
    },
    "pt-BR-experimento": {
        "name": "EXPERIMENTO EXTREMO",
        "style": "extreme_exp",
        "essence": "Experimentos malucos de física e objetos extremos ('1 tonelada de gelo num vulcão', 'prensa hidráulica').",
    },
    "pt-BR-misterios": {
        "name": "MISTÉRIOS REAIS",
        "style": "real_mysteries",
        "essence": "Lugares proibidos, ilhas secretas e casos reais inexplicáveis contados em animação 2.5D.",
    },
    "pt-BR-maquinas": {
        "name": "MÁQUINAS POR DENTRO",
        "style": "machines_3d",
        "essence": "Motor de avião, submarino, montanha-russa e carros abertos por dentro em corte 3D (motor_v4).",
    },
    "pt-BR-abrigo": {
        "name": "SOBREVIVÊNCIA EXTREMA",
        "style": "shelter_3d",
        "essence": "Construindo abrigos na neve, floresta, deserto e ilha deserta em corte 3D com Feijãozinho (motor_v4).",
    },
    "pt-BR-reddit": {
        "name": "Rei Do Reddit",
        "style": "reddit",
        "essence": "Relato em 1ª pessoa estilo desabafo/karma instantâneo brasileiro ('Eu fui babaca?'). Adapte conflitos reais em alta no Brasil (trabalho, família, dinheiro, vizinhos, namoro) — PROIBIDO repetir cunhada/buffet.",
    },
    "pt-BR-feito": {
        "name": "COMO É FEITO",
        "style": "how_its_made",
        "essence": "Diorama 3D em corte transversal com Feijãozinho 3D (Problema -> Solução de Engenharia -> Recompensa Visual). Adapte tendências para engenharia prática, construção, ciência por dentro ou DIY no quintal.",
    },
}


def fetch_google_trends_br() -> list[str]:
    """Coleta termos em alta AGORA no Google Trends Brasil via RSS público (0 cota)."""
    url = "https://trends.google.com/trending/rss?geo=BR"
    try:
        req = urllib.request.Request(
            url,
            headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"},
        )
        with urllib.request.urlopen(req, timeout=12) as resp:
            xml_bytes = resp.read()
        root = ET.fromstring(xml_bytes)
        items = []
        for item in root.findall(".//item/title"):
            t = (item.text or "").strip()
            if t and t not in items:
                items.append(t)
        log_line("PESQUISADOR", f"Google Trends BR: {len(items)} tendências coletadas.")
        return items[:20]
    except Exception as e:
        log_line("PESQUISADOR", f"Aviso Google Trends BR: {e}", "WARN")
        return []


def fetch_youtube_suggest_br(queries: list[str]) -> list[str]:
    """Coleta buscas reais em alta no YouTube Brasil."""
    found: list[str] = []
    for q in queries:
        url = (
            "https://suggestqueries.google.com/complete/search?"
            f"client=firefox&ds=yt&hl=pt&gl=BR&q={urllib.parse.quote(q)}"
        )
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(req, timeout=8) as resp:
                data = json.loads(resp.read().decode("utf-8", errors="ignore"))
            if isinstance(data, list) and len(data) > 1 and isinstance(data[1], list):
                for s in data[1][:4]:
                    if isinstance(s, str) and s not in found:
                        found.append(s)
        except Exception:
            continue
    log_line("PESQUISADOR", f"YouTube Suggest BR: {len(found)} sinais coletados.")
    return found[:30]


def fetch_reddit_br_hot() -> list[str]:
    """Coleta temas quentes do Reddit Brasil (público, sem chave)."""
    titles: list[str] = []
    for sub in ("desabafos", "EuSouOBabaca", "conversas"):
        url = f"https://www.reddit.com/r/{sub}/hot.json?limit=6"
        try:
            req = urllib.request.Request(
                url,
                headers={"User-Agent": "ProjetoMegaBrain-Researcher/1.0"},
            )
            with urllib.request.urlopen(req, timeout=10) as resp:
                data = json.loads(resp.read().decode("utf-8", errors="ignore"))
            for child in data.get("data", {}).get("children", []):
                t = (child.get("data", {}).get("title") or "").strip()
                if t and not child.get("data", {}).get("stickied"):
                    titles.append(f"[r/{sub}] {t}")
        except Exception:
            continue
    log_line("PESQUISADOR", f"Reddit BR: {len(titles)} tópicos quentes coletados.")
    return titles[:15]


def run_research() -> dict[str, Any]:
    now_brt = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=-3)))
    today_str = now_brt.strftime("%Y-%m-%d")
    project_day = max(1, (now_brt.date() - datetime.date(2026, 12, 19)).days + 1)

    log_line("PESQUISADOR", f"=== INICIANDO PESQUISA DIÁRIA (Dia {project_day} · {today_str}) ===")

    gtrends = fetch_google_trends_br()
    yt_signals = fetch_youtube_suggest_br([
        "e se voce shorts",
        "o que acontece com o corpo se",
        "como sobreviver se",
        "como funciona por dentro 3d",
        "erro de milhoes empresa",
        "diy quintal agua",
    ])
    reddit_hot = fetch_reddit_br_hot()

    history = load_history()
    past_titles = [e.get("title") or e.get("concept") or "" for e in history.get("episodes", [])[-40:]]

    prompt = f"""
Você é o AGENTE PESQUISADOR do "Projeto Mega Brain" (Dia {project_day} — {today_str}).
Sua missão diária é pegar o que está REALMENTE em alta no Brasil hoje e transformar em 1 ângulo viral sob medida para CADA UM dos 6 canais — SEM NUNCA DESCARACTERIZAR OU MUDAR O FORMATO DE NENHUM CANAL!

REGRA DE OURO (INVIOLÁVEL):
- A tendência serve como TEMPERO/GANCHO ATUAL para multiplicar views, mas o FORMATO, ESTILO e ESSÊNCIA de cada canal permanecem 100% intactos!
- Ignore política partidária, tragédias pesadas, crimes violentos ou fofoca irrelevante de subcelebridade que não encaixa no nicho.
- Se uma tendência do Google Trends não encaixar naturalmente num canal, use o sinal mais quente do YouTube Suggest / comportamento atual do Brasil que encaixe perfeitamente naquele canal!
- NUNCA repita temas já usados recentemente.

SINAIS REAIS DE HOJE NO BRASIL:
- Google Trends BR: {json.dumps(gtrends, ensure_ascii=False)}
- YouTube Suggest BR: {json.dumps(yt_signals, ensure_ascii=False)}
- Reddit Brasil em alta: {json.dumps(reddit_hot, ensure_ascii=False)}

TEMAS JÁ POSTADOS (NÃO REPETIR):
{json.dumps(past_titles, ensure_ascii=False)}

ESSÊNCIA OBRIGATÓRIA DE CADA CANAL:
{json.dumps(CHANNEL_ESSENCES, ensure_ascii=False, indent=2)}

Responda EXCLUSIVAMENTE em JSON válido neste formato:
{{
  "date": "{today_str}",
  "project_day": {project_day},
  "top_brazil_trends": ["tendência real filtrada 1", "tendência 2", "tendência 3", "tendência 4", "tendência 5"],
  "channels": {{
    "pt-BR": {{
      "trend_used": "Qual tendência/comportamento atual inspirou",
      "concept": "Conceito curto no formato exato 'E se...'",
      "hook": "Gancho explosivo dos primeiros 2 segundos",
      "why_it_fits": "Por que isso preserva 100% a essência do canal"
    }},
    "pt-BR-corpo": {{
      "trend_used": "...",
      "concept": "Conceito curto no formato exato 'O que acontece no seu corpo se...'",
      "hook": "...",
      "why_it_fits": "..."
    }},
    "pt-BR-sobreviver": {{
      "trend_used": "...",
      "concept": "Conceito curto no formato exato 'Como sobreviver / O que fazer se...'",
      "hook": "...",
      "why_it_fits": "..."
    }},
    "pt-BR-negocios": {{
      "trend_used": "...",
      "concept": "Conceito curto de fortuna/erro bilionário ou jogada genial",
      "hook": "...",
      "why_it_fits": "..."
    }},
    "pt-BR-reddit": {{
      "trend_used": "...",
      "concept": "Tema de conflito real brasileiro em 1ª pessoa (SEM cunhada/buffet!)",
      "hook": "...",
      "why_it_fits": "..."
    }},
    "pt-BR-feito": {{
      "trend_used": "...",
      "concept": "Projeto de engenharia/construção/DIY em corte transversal 3D",
      "hook": "...",
      "why_it_fits": "..."
    }}
  }}
}}
"""
    research = call_gemini_json(prompt, temperature=0.7)
    research["date"] = today_str
    research["project_day"] = project_day
    research["updated_at"] = now_brt.strftime("%d/%m/%Y %H:%M:%S (Brasília)")
    research["sources_counts"] = {
        "google_trends_br": len(gtrends),
        "youtube_suggest_br": len(yt_signals),
        "reddit_br": len(reddit_hot),
    }

    RESEARCH_FILE.parent.mkdir(parents=True, exist_ok=True)
    RESEARCH_FILE.write_text(json.dumps(research, indent=2, ensure_ascii=False), encoding="utf-8")
    log_line("PESQUISADOR", f"Pesquisa diária salva em {RESEARCH_FILE.name} para todos os 6 canais!")
    return research


if __name__ == "__main__":
    run_research()
