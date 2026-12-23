#!/usr/bin/env python3
"""
Agente 1 — Caçador de Tendências (01_trend_scout.py)
Coleta sinais reais de busca (YouTube Autocomplete) e usa Gemini Flash para
selecionar a melhor ideia viral no estilo 2.5D ("E se...", escalada por dias),
evitando repetir episódios já produzidos em data/episodes_history.json.
"""

from __future__ import annotations

import argparse
import json
import sys
import urllib.parse
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import DATA_DIR, call_gemini_json, load_history, log_line, slugify

SEEDS_BY_STYLE = {
    "what_if": {
        "pt-BR": [
            "e se voce ganhasse",
            "e se seu qi",
            "dia 1 vs dia 100",
            "o que aconteceria se voce nunca",
            "voce apertaria o botao",
        ],
        "en-US": [
            "what if your iq",
            "what if you got 1 dollar every",
            "day 1 vs day 100",
            "what happens if you never",
            "would you press the button",
        ],
    },
    "real_stories": {
        "pt-BR": [
            "o homem que vendeu",
            "maior golpe da historia",
            "historia real mais bizarra",
            "como ele enganou",
            "sobreviveu impossivel historia real",
        ],
        "en-US": [
            "the man who sold",
            "craziest con artist in history",
            "unbelievable true story",
            "how he tricked",
            "insane survival true story",
        ],
    },
    "survival": {
        "pt-BR": [
            "como sobreviver se",
            "o que fazer se um elevador",
            "como escapar de um",
            "como sobreviver a um ataque",
            "dicas de sobrevivencia extrema",
        ],
        "en-US": [
            "how to survive a falling elevator",
            "how to survive a shark attack",
            "what to do if trapped in",
        ],
    },
    "versus": {
        "pt-BR": [
            "100 humanos vs",
            "quem vence batalha",
            "1 bilhao de formigas vs",
            "gorila vs urso",
            "tanque vs drones",
        ],
        "en-US": [
            "100 humans vs 1 gorilla",
            "who would win battle",
            "1 billion ants vs",
        ],
    },
    "body_science": {
        "pt-BR": [
            "o que acontece com seu corpo se",
            "48 horas sem dormir o que acontece",
            "30 dias sem acucar corpo",
            "o que o energetico faz no coracao",
            "curiosidades do corpo humano",
        ],
        "en-US": [
            "what happens to your body if",
            "48 hours without sleep brain",
        ],
    },
    "business": {
        "pt-BR": [
            "ficou milionario vendendo coisa absurda",
            "golpe genial que deu milhoes",
            "erro de bilhoes historia real",
            "garoto ficou rico com ideia simples",
            "vendeu pedra e ficou milionario",
        ],
        "en-US": [
            "became millionaire selling crazy thing",
            "biggest billion dollar mistake",
        ],
    },
    "how_its_made": {
        "pt-BR": [
            "como um telhado funciona sem dar goteira",
            "como o elevador nao despenca se o cabo arrebentar",
            "como a maquina de raio x ve seu osso por dentro",
            "como constroem pontes gigantes dentro da agua",
            "como funciona o freio abs para o carro nao derrapar",
        ],
        "en-US": ["how a roof works without leaking"],
    },
    "backyard_diy": {
        "pt-BR": [
            "cave um buraco encha de agua e tenha uma fazenda de patos",
            "como criar peixes e verduras juntos no quintal aquaponia",
            "como fazer uma cisterna subterranea de agua da chuva no quintal",
            "como fazer uma piscina natural limpa sem cloro com plantas e peixes",
            "como fazer um abrigo na floresta que nao gela a noite",
            "como construir um bunker subterraneo no quintal",
            "como funciona um poco artesiano por dentro da terra",
        ],
    },
    "animal_science": {
        "pt-BR": [
            "por que o ronronar do gato cura os proprios ossos",
            "como e um formigueiro gigante por dentro da terra",
            "por que cachorros giram em circulo antes de dormir",
            "como o camaleao muda de cor por dentro da pele",
            "por que o peixe eletrico nao toma o proprio choque",
        ],
    },
    "weird_history": {
        "pt-BR": [
            "por que castelos medievais tinham escadas em espiral pra direita",
            "como funcionava uma armadura medieval por dentro",
            "como os medicos antigos tratavam dor de cabeca",
            "como os egipcios moviam blocos gigantes nas piramides",
            "como funcionavam as armadilhas dentro das tumbas antigas",
        ],
    },
    "space_science": {
        "pt-BR": [
            "o que tem por dentro de jupiter se voce cair la",
            "como um foguete espacial funciona por dentro na decolagem",
            "o que acontece se voce cair dentro de um buraco negro",
            "como os astronautas dormem e tomam banho na estacao espacial",
            "por que chove diamantes em netuno e urano",
        ],
    },
    "mind_science": {
        "pt-BR": [
            "por que voce acorda caindo no meio do sono",
            "o que acontece no seu cerebro durante a paralisia do sono",
            "por que o tempo parece passar mais devagar no perigo",
            "como o cerebro cria deja vu em segundos",
            "o que acontece com sua mente se ficar 72 horas no escuro total",
        ],
    },
    "battle": {
        "pt-BR": [
            "100 humanos contra 1 gorila quem vence",
            "tubarao branco contra crocodilo gigante quem vence",
            "leao contra tigre siberiano quem vence na fisica",
            "urso polar contra gorila gigante quem vence",
            "orcamento infinito 1000 abelhas contra 1 vespa gigante",
        ],
    },
    "extreme_exp": {
        "pt-BR": [
            "o que acontece se jogar 1 tonelada de gelo num vulcao",
            "o que acontece se prensar um diamante na prensa hidraulica",
            "o que acontece se cair uma moeda do topo do everest",
            "o que acontece se abrir a porta de um aviao a 10 mil metros",
        ],
    },
    "real_mysteries": {
        "pt-BR": [
            "a ilha proibida onde ninguem pode pisar",
            "o misterio do navio fantasma encontrado sem ninguem",
            "o lugar mais fundo do oceano que quase ninguem chegou",
            "a cidade subterranea descoberta por acidente numa reforma",
        ],
    },
    "machines_3d": {
        "pt-BR": [
            "como funciona uma turbina de aviao por dentro em 3d",
            "como um submarino afunda e sobe debaixo dagua por dentro",
            "como funciona o motor de um carro por dentro",
            "como a montanha russa nao cai no looping por dentro",
            "como funciona a caixa preta de um aviao por dentro",
        ],
    },
    "shelter_3d": {
        "pt-BR": [
            "como construir um abrigo na floresta que nao gela a noite",
            "como construir um iglu na neve que esquenta por dentro",
            "como fazer um abrigo subterraneo no deserto contra calor extremo",
            "como sobreviver 30 dias numa ilha deserta construindo abrigo",
            "como fazer uma cabana na arvore a prova de tempestade",
        ],
    },
    "magic_city": {
        "pt-BR": [
            "nessa cidade cada promessa te prende numa corda na pessoa",
            "nessa cidade a cada mentira suas pernas crescem mais",
            "nessa cidade todo desenho na areia vira verdade",
            "nessa cidade cada segredo vira um balao na sua cabeca",
            "nessa cidade voce nasce com um numero em cima da cabeca",
        ],
        "en-US": [
            "in this city every promise ties you with a rope",
            "in this city every lie makes your legs grow",
        ],
    },
}


def fetch_youtube_suggestions(query: str, lang: str) -> list[str]:
    hl = "pt" if lang.startswith("pt") else "en"
    gl = "BR" if lang.startswith("pt") else "US"
    url = (
        "https://suggestqueries.google.com/complete/search?"
        f"client=firefox&ds=yt&hl={hl}&gl={gl}&q={urllib.parse.quote(query)}"
    )
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=8) as resp:
            data = json.loads(resp.read().decode("utf-8", errors="replace"))
        return [str(x) for x in (data[1] if len(data) > 1 else [])][:6]
    except Exception:
        return []


def select_idea(lang: str = "pt-BR", custom_topic: str | None = None, style: str = "what_if") -> dict:
    history = load_history()
    past_titles = [ep.get("title", "") for ep in history.get("episodes", [])]
    past_slugs = {ep.get("slug", "") for ep in history.get("episodes", [])}

    if custom_topic:
        log_line("TREND_SCOUT", f"Usando tema customizado ({style}): {custom_topic}")
        slug = slugify(custom_topic)
        return {
            "slug": slug,
            "lang": lang,
            "style": style,
            "concept": custom_topic,
            "hook": custom_topic,
            "why_viral": "Tema selecionado manualmente pelo operador.",
            "escalation_arc": ["Ato 1: Gancho", "Ato 2: O Plano", "Ato 3: A Virada", "Ato 4: O Final Absurdo"],
            "viral_score": 95,
        }

    log_line("TREND_SCOUT", f"Coletando sugestões reais do YouTube ({lang} | style={style})...")
    signals: list[str] = []
    style_seeds = SEEDS_BY_STYLE.get(style, SEEDS_BY_STYLE["what_if"])
    for seed in style_seeds.get(lang, style_seeds["pt-BR"]):
        signals.extend(fetch_youtube_suggestions(seed, lang))
    signals = list(dict.fromkeys(signals))[:25]
    log_line("TREND_SCOUT", f"{len(signals)} sinais reais coletados do YouTube Suggest.")

    lang_label = "Português do Brasil (pt-BR)" if lang.startswith("pt") else "English (en-US)"
    insights_block = ""
    insights_path = DATA_DIR / "analyst_insights.json"
    style_to_ch_label = {
        "what_if": "E se...",
        "body_science": "CORPO EXPLICADO",
        "survival": "Manual Do Perigo",
        "business": "MUNDO NO QUINTAL",
        "backyard_diy": "MUNDO NO QUINTAL",
        "how_its_made": "COMO É FEITO",
        "animal_science": "ANIMAIS EXPLICADOS",
        "weird_history": "HISTÓRIAS BIZARRAS",
        "space_science": "UNIVERSO EXPLICADO",
        "mind_science": "MENTE EXPLICADA",
        "battle": "QUEM VENCE?",
        "extreme_exp": "EXPERIMENTO EXTREMO",
        "real_mysteries": "MISTÉRIOS REAIS",
        "machines_3d": "MÁQUINAS POR DENTRO",
        "shelter_3d": "SOBREVIVÊNCIA EXTREMA",
    }
    if insights_path.exists():
        try:
            ins = json.loads(insights_path.read_text(encoding="utf-8"))
            ch_label = style_to_ch_label.get(style, "")
            ch_order = (ins.get("per_channel") or {}).get(ch_label, "")
            insights_block = (
                "\nORDENS OBRIGATÓRIAS DO JUIZ (APLICAR NESTE TEMA — baseadas em métricas reais):\n"
                f"- Padrões vencedores: {json.dumps(ins.get('winning_patterns', []), ensure_ascii=False)}\n"
                f"- Evitar: {json.dumps(ins.get('avoid_patterns', []), ensure_ascii=False)}\n"
                f"- Foco da rede: {ins.get('next_week_directives', '')}\n"
                + (f"- ORDEM ESPECÍFICA PARA {ch_label}: {ch_order}\n" if ch_order else "")
            )
        except Exception:
            pass

    if style == "real_stories":
        style_desc = (
            'um canal viral de HISTÓRIAS REAIS ABSURDAS em animação cartoon 2.5D '
            '(estilo: "Esse homem vendeu a Torre Eiffel que nem era dele por uma mala de dinheiro, e voltou 6 meses depois para vender de novo..."). '
            'Foco em golpes históricos reais, fugas impossíveis, erros bilionários, gênios malucos e casos reais de sobrevivência extrema. '
            'O gancho dos primeiros 2 segundos precisa revelar o absurdo da história real imediatamente!'
        )
        arc_example = '["Ato 1: O Gancho Absurdo", "Ato 2: O Plano Genial", "Ato 3: O Clímax Tenso", "Ato 4: O Desfecho Real"]'
    elif style == "survival":
        style_desc = (
            'um canal viral chamado "COMO SOBREVIVER" em animação 2.5D focado em situações extremas de perigo '
            '(ex: "Como sobreviver se o elevador despencar", "O que fazer se seu carro cair num rio", "Como escapar de um ataque de urso"). '
            'Mostre primeiro o erro fatal que 99% das pessoas cometem e depois o passo a passo real que salva a vida!'
        )
        arc_example = '["PERIGO: O Cenário", "ERRO FATAL: O que NÃO fazer", "PASSO CERTO: A técnica real", "SOBREVIVEU: O detalhe final"]'
    elif style == "versus":
        style_desc = (
            'um canal viral chamado "QUEM VENCE?" em animação 2.5D simulando batalhas absurdas e comparações épicas '
            '(ex: "100 humanos vs 1 gorila", "1 milhão de formigas vs 1 escorpião gigante", "1 tanque de guerra vs 10.000 drones"). '
            'O objetivo é criar debate acalorado nos comentários e manter suspense até o vencedor final no Round 4!'
        )
        arc_example = '["ROUND 1: O Encontro", "ROUND 2: A Vantagem", "ROUND 3: A Virada", "FINAL: O Vencedor"]'
    elif style == "body_science":
        style_desc = (
            'um canal viral chamado "CORPO EXPLICADO" em animação 2.5D sobre cenários ABSURDOS e extremos no corpo humano '
            '(ex: "O que acontece se você tomar 10 energéticos seguidos", "E se você não dormir por 10 dias", '
            '"O que acontece se você só beber refrigerante por 1 mês"). Curiosidade extrema, ritmo viciante e escalada chocante!'
        )
        arc_example = '["10 MINUTOS: O Início", "1 HORA: O Pico", "24 HORAS: O Alerta", "FINAL: O Limite"]'
    elif style in ("business", "backyard_diy"):
        style_desc = (
            'um canal viral chamado "MUNDO NO QUINTAL" em diorama 3D de corte transversal sobre projetos incríveis de quintal '
            '(fazenda de patos, piscina natural, horta subterrânea, bunker no quintal, casa na árvore, poço artesanal). '
            'Foco em Problema -> Solução criativa -> Economia real -> Recompensa visual satisfatória!'
        )
        arc_example = '["PASSO 1: A Ideia", "PROBLEMA: Deu Ruim", "SOLUÇÃO: O Truque", "FINAL: Sistema Pronto"]'
    elif style == "how_its_made":
        style_desc = (
            'um canal viral chamado "COMO É FEITO" em diorama 3D de corte transversal mostrando o Feijãozinho CONSTRUINDO coisas reais passo a passo '
            '(telhado à prova de chuva, geladeira natural subterrânea, filtro de água caseiro, forno de barro, ponte de madeira, piscina natural, casa na árvore, poço artesanal, estufa). '
            'PROIBIDO falar de jato, avião ou Fórmula 1 (isso é de outro canal)! Foco 100% em CONSTRUÇÃO passo a passo em 2ª pessoa com recompensa visual no final!'
        )
        arc_example = '["INÍCIO: O Desafio", "ERRO COMUM", "TRUQUE DE ENGENHARIA", "RESULTADO FINAL"]'
    elif style == "animal_science":
        style_desc = (
            'um canal viral chamado "ANIMAIS EXPLICADOS" em 3D mostrando superpoderes, tocas subterrâneas e segredos bizarros de animais '
            '(ex: "Como os castores constroem represas por dentro", "Por que o formigueiro não alaga na chuva", "Como o polvo escapa de qualquer lugar").'
        )
        arc_example = '["O SEGREDO", "POR DENTRO", "A ARMADILHA", "O RESULTADO"]'
    elif style == "weird_history":
        style_desc = (
            'um canal viral chamado "HISTÓRIAS BIZARRAS" em 3D mostrando invenções antigas, armadilhas de pirâmides, castelos medievais e fatos históricos chocantes.'
        )
        arc_example = '["O MISTÉRIO ANTIGO", "COMO FUNCIONAVA", "A VIRADA", "O QUE DESCOBRIRAM"]'
    elif style == "space_science":
        style_desc = (
            'um canal viral chamado "UNIVERSO EXPLICADO" em 3D sobre planetas bizarros, buracos negros, foguetes por dentro e sobrevivência no espaço.'
        )
        arc_example = '["NO ESPAÇO", "O FENÔMENO", "O EXTREMO", "O FINAL CÓSMICO"]'
    elif style == "mind_science":
        style_desc = (
            'um canal viral chamado "MENTE EXPLICADA" em 3D sobre truques do cérebro, paralisia do sono, déjà vu, ilusões mentais e psicologia extrema.'
        )
        arc_example = '["O SINTOMA", "DENTRO DO CÉREBRO", "A EXPLICAÇÃO", "O TRUQUE FINAL"]'
    elif style == "battle":
        style_desc = (
            'um canal viral chamado "QUEM VENCE?" em animação 2.5D simulando batalhas absurdas e comparações épicas '
            '(ex: "100 humanos vs 1 gorila", "Tubarão branco vs crocodilo gigante"). Suspense até o vencedor no final!'
        )
        arc_example = '["ROUND 1: O Encontro", "ROUND 2: A Vantagem", "ROUND 3: A Virada", "FINAL: O Vencedor"]'
    elif style == "extreme_exp":
        style_desc = (
            'um canal viral chamado "EXPERIMENTO EXTREMO" em animação 2.5D testando experimentos malucos de física e química '
            '(ex: "O que acontece se jogar 1 tonelada de gelo num vulcão", "Prensa hidráulica vs diamante").'
        )
        arc_example = '["O TESTE", "IMPACTO INICIAL", "REAÇÃO EXTREMA", "O RESULTADO"]'
    elif style == "real_mysteries":
        style_desc = (
            'um canal viral chamado "MISTÉRIOS REAIS" em animação 2.5D sobre lugares proibidos, cidades subterrâneas, navios fantasmas e enigmas reais.'
        )
        arc_example = '["A DESCOBERTA", "AS PISTAS", "O MISTÉRIO", "A VERDADE"]'
    elif style == "machines_3d":
        style_desc = (
            'um canal viral chamado "MÁQUINAS POR DENTRO" em 3D de corte transversal mostrando turbinas de avião, submarinos, motores, caixas-pretas e montanhas-russas por dentro.'
        )
        arc_example = '["A MÁQUINA", "POR DENTRO", "O SEGREDO MECÂNICO", "FUNCIONANDO"]'
    elif style == "shelter_3d":
        style_desc = (
            'um canal viral chamado "SOBREVIVÊNCIA EXTREMA" em 3D de corte transversal construindo abrigos na floresta, iglus na neve, bunkers no deserto e cabanas à prova de tempestade.'
        )
        arc_example = '["O PERIGO", "A CONSTRUÇÃO", "A NOITE EXTREMA", "ABRIGO SEGURO"]'
    else:
        style_desc = (
            'um canal viral chamado "E se..." de animações cartoon 2.5D no YouTube '
            '(histórias hipotéticas absurdas com escalada exponencial: Dia 1 -> Dia 5 -> Dia 15 -> Dia 30 com plot twist).'
        )
        arc_example = '["Dia 1: ...", "Dia 5: ...", "Dia 15: ...", "Dia 30: ..."]'

    research_block = ""
    style_to_ch_key = {
        "what_if": "pt-BR",
        "body_science": "pt-BR-corpo",
        "survival": "pt-BR-sobreviver",
        "business": "pt-BR-negocios",
        "backyard_diy": "pt-BR-negocios",
        "how_its_made": "pt-BR-feito",
        "animal_science": "pt-BR-animal",
        "weird_history": "pt-BR-historia",
        "space_science": "pt-BR-espaco",
        "mind_science": "pt-BR-real",
        "battle": "pt-BR-batalha",
        "extreme_exp": "pt-BR-experimento",
        "real_mysteries": "pt-BR-misterios",
        "machines_3d": "pt-BR-maquinas",
        "shelter_3d": "pt-BR-abrigo",
    }
    research_path = DATA_DIR / "daily_research.json"
    if research_path.exists():
        try:
            res_data = json.loads(research_path.read_text(encoding="utf-8"))
            ch_key = style_to_ch_key.get(style, "")
            ch_res = (res_data.get("channels") or {}).get(ch_key)
            if isinstance(ch_res, dict) and ch_res.get("concept"):
                research_block = (
                    f"\nPESQUISA DE TENDÊNCIAS DE HOJE ({res_data.get('date', '')} — Agente Pesquisador):\n"
                    f"- Tendência em alta no Brasil: {ch_res.get('trend_used', '')}\n"
                    f"- Conceito sugerido (mantendo 100% a essência do canal): {ch_res.get('concept', '')}\n"
                    f"- Gancho sugerido: {ch_res.get('hook', '')}\n"
                    "- USE essa tendência como inspiração principal se ainda não tiver sido postada, SEM perder o formato e a essência original do canal!\n"
                )
        except Exception:
            pass

    # Loop de aprovação: Gemini gera 5 ideias -> O CHEFE (Groq) aprova ou recusa com feedback (até 3 rodadas!)
    import importlib.util
    boss_spec = importlib.util.spec_from_file_location("boss_approver", Path(__file__).resolve().parent / "12_boss_approver.py")
    boss_mod = importlib.util.module_from_spec(boss_spec) if boss_spec and boss_spec.loader else None
    if boss_spec and boss_spec.loader and boss_mod:
        boss_spec.loader.exec_module(boss_mod)

    ch_key_eff = style_to_ch_key.get(style, lang)
    ch_label_eff = style_to_ch_label.get(style, style)
    rejected_notes: list[str] = []
    best_overall: dict | None = None
    best_overall_score = -1
    winner: dict = {}

    for round_num in range(1, 6):
        boss_feedback_block = ""
        if rejected_notes:
            boss_feedback_block = (
                "\nBRONCA DO CHEFE NAS RODADAS ANTERIORES (OBRIGATÓRIO CORRIGIR AGORA!):\n"
                + "\n".join(f"- {note}" for note in rejected_notes)
                + "\nGere 5 ideias COMPLETAMENTE NOVAS, muito mais fortes, virais e fiéis ao canal!\n"
            )

        prompt = f"""
Você é o Agente Caçador de Tendências de {style_desc}

Idioma do canal: {lang_label}
Sinais reais de busca no YouTube agora:
{json.dumps(signals, ensure_ascii=False)}

Episódios já produzidos (NÃO REPETIR):
{json.dumps(past_titles, ensure_ascii=False)}
{insights_block}
{research_block}
{boss_feedback_block}

Gere 5 ideias originais com altíssimo potencial de retenção (curiosidade imediata nos primeiros 2 segundos, meta de 1.000+ views) e escolha a MELHOR ideia (campo "winner").

Responda EXCLUSIVAMENTE em JSON com este formato:
{{
  "candidates": [
    {{
      "concept": "Título-conceito curto e magnético",
      "hook": "Frase de gancho dos primeiros 3 segundos",
      "escalation_arc": {arc_example},
      "viral_score": 92,
      "why_viral": "Por que gera curiosidade e comentários"
    }}
  ],
  "winner": {{
    "concept": "Título-conceito da vencedora",
    "hook": "Frase de gancho da vencedora",
    "escalation_arc": {arc_example},
    "viral_score": 96,
    "why_viral": "Motivo da escolha"
  }}
}}
"""
        result = call_gemini_json(prompt, temperature=0.9)
        cands = list(result.get("candidates") or [])
        gem_winner = result.get("winner")
        if isinstance(gem_winner, dict) and gem_winner.get("concept"):
            if not any(c.get("concept") == gem_winner.get("concept") for c in cands):
                cands.insert(0, gem_winner)
        if not cands:
            cands = [gem_winner or {}]

        if boss_mod is not None:
            verdict = boss_mod.review_ideas_with_boss(
                channel_key=ch_key_eff,
                channel_label=ch_label_eff,
                style=style,
                style_desc=style_desc,
                candidates=cands,
                research_block=research_block,
                insights_block=insights_block,
                past_titles=past_titles,
                round_num=round_num,
                max_rounds=5,
                min_score=80,
            )
            chosen = cands[verdict["chosen_index"]]
            chosen["boss_score"] = verdict["score"]
            chosen["boss_reason"] = verdict["reason"]
            chosen["boss_round"] = round_num

            if verdict["score"] > best_overall_score:
                best_overall_score = verdict["score"]
                best_overall = chosen

            if verdict["approved"]:
                winner = chosen
                break
            else:
                rejected_notes.append(
                    f"Rodada {round_num} RECUSADA ({verdict['score']}/100): '{chosen.get('concept', '')}' — "
                    f"Motivo: {verdict['reason']} | Correção: {verdict['feedback_for_gemini']}"
                )
        else:
            winner = cands[0]
            break

    if not winner:
        winner = best_overall or {}
        log_line("TREND_SCOUT", f"[{ch_label_eff}] Após 5 rodadas rigorosas, seguindo com a melhor nota do Chefe ({best_overall_score}/100): '{winner.get('concept', '')}'")

    base_slug = slugify(winner.get("concept", "episodio_viral"))
    slug = base_slug
    suffix = 2
    while slug in past_slugs:
        slug = f"{base_slug}_{suffix}"
        suffix += 1

    winner["slug"] = slug
    winner["lang"] = lang
    winner["style"] = style
    winner["signals_sample"] = signals[:10]

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    out_path = DATA_DIR / "last_idea.json"
    out_path.write_text(json.dumps(winner, indent=2, ensure_ascii=False), encoding="utf-8")
    log_line("TREND_SCOUT", f"Ideia vencedora ({style}): '{winner['concept']}' (slug={slug}, score={winner.get('viral_score')})")
    return winner


def main() -> int:
    parser = argparse.ArgumentParser(description="Agente Caçador de Tendências")
    parser.add_argument("--lang", default="pt-BR", choices=["pt-BR", "en-US"])
    parser.add_argument("--style", default="what_if", choices=["what_if", "real_stories", "survival", "versus", "body_science", "business"])
    parser.add_argument("--topic", default=None, help="Tema manual opcional")
    args = parser.parse_args()
    idea = select_idea(lang=args.lang, custom_topic=args.topic, style=args.style)
    print(json.dumps(idea, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
