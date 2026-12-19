#!/usr/bin/env python3
"""
Agente 2 — Roteirista & Diretor JSON (02_episode_writer.py)
Transforma a ideia vencedora em um `projects/<slug>/video.json` 100% compatível
com o motor video-engine-25d + `projects/<slug>/metadata.json` (título CTR,
descrição, tags e texto de thumbnail), com validação/saneamento automático.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import (
    DATA_DIR,
    PROJECTS_DIR,
    call_gemini_json,
    load_schema,
    log_line,
    slugify,
)


def build_default_cast_and_assets(lang: str, schema: dict[str, Any]) -> tuple[dict, list[dict]]:
    voices = schema["defaultVoices"].get(lang, schema["defaultVoices"]["pt-BR"])
    protag_name = "Léo" if lang.startswith("pt") else "Leo"
    friend_name = "Max"
    female_name = "Sofia"
    antag_name = "Agente" if lang.startswith("pt") else "Agent"

    characters_assets = {
        "leo_asset": {
            "type": "cartoon2d",
            "gender": "male",
            "skin": "#d99b66",
            "hairStyle": "short",
            "hairColor": "#311b47",
            "outfit": "tshirt",
            "color": "#f59e0b",
            "accentColor": "#2f6f76",
            "accessory": "cap",
            "accessoryColor": "#2dd4bf",
            "shoeColor": "#5e2b5e",
            "freckles": "dots",
            "scale": 1.05,
        },
        "max_asset": {
            "type": "cartoon2d",
            "gender": "male",
            "skin": "#f1c27d",
            "hairStyle": "spiky",
            "hairColor": "#2b2118",
            "outfit": "hoodie",
            "color": "#007bff",
            "accentColor": "#2b3a67",
            "accessory": "headphones",
            "accessoryColor": "#ef4444",
            "shoeColor": "#343a40",
            "freckles": "none",
            "scale": 1.05,
        },
        "sofia_asset": {
            "type": "cartoon2d",
            "gender": "female",
            "skin": "#f5cba7",
            "hairStyle": "long_wavy",
            "hairColor": "#4a2c1d",
            "outfit": "dress",
            "color": "#ff6b9d",
            "accentColor": "#b5179e",
            "accessory": "bow",
            "accessoryColor": "#ffd166",
            "shoeColor": "#d6336c",
            "freckles": "blush",
            "scale": 1.05,
        },
        "agente_asset": {
            "type": "cartoon2d",
            "gender": "male",
            "skin": "#e0ac69",
            "hairStyle": "side_part",
            "hairColor": "#1e1b24",
            "outfit": "suit",
            "color": "#2b2d42",
            "accentColor": "#1e202b",
            "accessory": "sunglasses",
            "accessoryColor": "#111113",
            "shoeColor": "#16141a",
            "freckles": "none",
            "scale": 1.08,
        },
    }

    cast = [
        {
            "id": "leo",
            "assetId": "leo_asset",
            "name": protag_name,
            "voiceId": voices["protagonist"]["voiceId"],
            "edgeVoice": voices["protagonist"]["edgeVoice"],
            "pitch": voices["protagonist"]["pitch"],
            "expression": "neutral",
            "position": [-0.95, 0, 1.3],
            "rotationY": 0,
        },
        {
            "id": "max",
            "assetId": "max_asset",
            "name": friend_name,
            "voiceId": voices["friend"]["voiceId"],
            "edgeVoice": voices["friend"]["edgeVoice"],
            "pitch": voices["friend"]["pitch"],
            "expression": "neutral",
            "flipX": True,
            "position": [0.95, 0, 1.3],
            "rotationY": 0,
        },
        {
            "id": "sofia",
            "assetId": "sofia_asset",
            "name": female_name,
            "voiceId": voices["female"]["voiceId"],
            "edgeVoice": voices["female"]["edgeVoice"],
            "pitch": voices["female"]["pitch"],
            "expression": "surprised",
            "flipX": True,
            "position": [2.05, 0, 0.2],
            "rotationY": 0,
        },
        {
            "id": "agente",
            "assetId": "agente_asset",
            "name": antag_name,
            "voiceId": voices["antagonist"]["voiceId"],
            "edgeVoice": voices["antagonist"]["edgeVoice"],
            "pitch": voices["antagonist"]["pitch"],
            "expression": "angry",
            "flipX": True,
            "position": [2.0, 0, -0.1],
            "rotationY": 0,
        },
    ]
    return characters_assets, cast


def sanitize_episode(
    raw: dict[str, Any],
    idea: dict[str, Any],
    aspect: str,
    schema: dict[str, Any],
) -> tuple[dict[str, Any], dict[str, Any]]:
    lang = idea.get("lang", "pt-BR")
    voices = schema["defaultVoices"].get(lang, schema["defaultVoices"]["pt-BR"])
    width, height = (1080, 1920) if aspect == "9:16" else (1920, 1080)

    supported_themes = set(schema["supportedThemes"])
    theme_bgs = schema["themeBackgrounds"]
    valid_expressions = set(schema["characterOptions"]["expression"])
    valid_actions = set(schema["characterOptions"]["actions"])

    characters_assets, cast = build_default_cast_and_assets(lang, schema)
    valid_cast_ids = {c["id"] for c in cast}

    props_assets = {
        "banco_praca": {"type": "procedural_bench"},
        "dinheiro_maleta": {"type": "procedural_cash_stack"},
        "mesa_lab": {"type": "procedural_box", "size": [2.4, 0.9, 1.1], "color": "#495057"},
        "reator_azul": {"type": "procedural_reactor"},
    }
    valid_prop_ids = set(props_assets.keys())

    scenes_out: list[dict[str, Any]] = []
    raw_scenes = raw.get("scenes") or []
    dlg_counter = 1

    for idx, sc in enumerate(raw_scenes, start=1):
        theme = sc.get("theme", "park")
        if theme not in supported_themes:
            theme = "park"
        bg = theme_bgs.get(theme, "#8ed6ff")

        # Props
        scene_props = []
        for p_idx, p_name in enumerate(sc.get("props") or [], start=1):
            if p_name in valid_prop_ids:
                scene_props.append(
                    {
                        "id": f"prop_{idx}_{p_idx}",
                        "assetId": p_name,
                        "position": [0 if p_idx == 1 else (1.8 if p_idx == 2 else -1.8), 0, -0.5],
                        "rotation": [0, 0, 0],
                    }
                )

        # Cast visible
        cast_vis = [c for c in (sc.get("castVisible") or ["leo", "max"]) if c in valid_cast_ids]
        if not cast_vis:
            cast_vis = ["leo", "max"]

        # Dialogues
        dialogues_out = []
        tracks_out = []
        t_cursor = 1.0
        for line in sc.get("dialogue") or []:
            char_id = line.get("characterId", "narrator")
            if char_id != "narrator" and char_id not in valid_cast_ids:
                char_id = "narrator"
            text = str(line.get("text", "")).strip()
            if not text:
                continue
            expr = line.get("expression", "neutral")
            if expr not in valid_expressions:
                expr = "neutral"
            action = line.get("action", "talk")
            if action not in valid_actions:
                action = "talk"

            est_dur = max(2.2, round(len(text.split()) / 2.6, 2))
            dlg_id = f"s{idx:02d}_d{dlg_counter:02d}_{char_id}"
            dlg_counter += 1

            dlg_obj: dict[str, Any] = {
                "id": dlg_id,
                "characterId": char_id,
                "startTime": round(t_cursor, 3),
                "text": text,
                "voiceSettings": {
                    "stability": 0.55 if char_id == "narrator" else 0.45,
                    "similarity_boost": 0.75,
                },
                "duration": est_dur,
            }
            if char_id != "narrator":
                dlg_obj["expression"] = expr
                tracks_out.append(
                    {
                        "time": round(t_cursor, 3),
                        "target": char_id,
                        "action": action,
                        "expression": expr,
                        "duration": est_dur,
                        "dialogueId": dlg_id,
                    }
                )
            dialogues_out.append(dlg_obj)
            t_cursor += est_dur + 0.3

        scene_dur = round(max(6.0, t_cursor + 0.6), 2)

        # Scene-level physical state for main visible character (works even in 100% narrator scenes)
        char_expr = sc.get("characterExpression")
        char_act = sc.get("characterAction")
        if (char_expr in valid_expressions or char_act in valid_actions) and cast_vis:
            state_track: dict[str, Any] = {
                "time": 0.0,
                "target": cast_vis[0],
                "duration": 99.0,
            }
            if char_expr in valid_expressions:
                state_track["expression"] = char_expr
            if char_act in valid_actions:
                state_track["action"] = char_act
            tracks_out.insert(0, state_track)

        # Optional X-Ray internal organs overlay
        valid_organs = {"stomach", "brain", "heart", "lungs", "kidneys"}
        valid_effects = {"burn", "dehydrate", "overdrive", "freeze"}
        raw_xray = sc.get("xray")
        xray_out = None
        if isinstance(raw_xray, dict):
            organ = str(raw_xray.get("targetOrgan", "stomach")).lower()
            if organ not in valid_organs:
                organ = "stomach"
            eff = str(raw_xray.get("effect", "burn")).lower()
            if eff not in valid_effects:
                eff = "burn"
            xray_out = {
                "liquidColor": str(raw_xray.get("liquidColor", "#39ff14"))[:20],
                "targetOrgan": organ,
                "effect": eff,
                "label": str(raw_xray.get("label", "RAIO-X INTERNO"))[:32],
            }

        # Dynamic 3-point camera movement
        cam_z = 8.6 if aspect == "9:16" else 6.8
        camera = [
            {
                "time": 0.0,
                "pos": [0.0, 2.1, cam_z],
                "lookAt": [0.0, 1.35, 0.4],
                "fov": 36,
                "easing": "easeInOutCubic",
            },
            {
                "time": round(scene_dur * 0.38, 2),
                "pos": [-0.85, 1.7, cam_z - 2.6],
                "lookAt": [-0.85, 1.25, 1.2],
                "fov": 33,
                "easing": "easeInOutCubic",
            },
            {
                "time": round(scene_dur * 0.72, 2),
                "pos": [0.85, 1.7, cam_z - 2.6],
                "lookAt": [0.85, 1.25, 1.2],
                "fov": 33,
                "easing": "easeInOutCubic",
            },
            {
                "time": scene_dur,
                "pos": [0.0, 2.0, cam_z - 0.8],
                "lookAt": [0.0, 1.3, 0.9],
                "fov": 35,
                "easing": "easeOutCubic",
            },
        ]

        is_dark = theme in {"night", "night_street", "bedroom_lab", "reactor"}
        scene_obj: dict[str, Any] = {
            "id": f"cena_{idx}",
            "duration": scene_dur,
            "transitionIn": {
                "duration": 1.0,
                "label": str(sc.get("label") or f"DIA {idx}").upper()[:28],
                "sublabel": str(sc.get("sublabel") or "").upper()[:36],
                "color": "#111113",
            },
            "transitionOut": {"duration": 0.35, "color": "#111113"},
            "environment": {
                "theme": theme,
                "backgroundColor": bg,
                "fog": {"color": bg, "density": 0.008 if is_dark else 0.006},
                "lights": {
                    "keyIntensity": 1.35 if is_dark else 1.9,
                    "fillIntensity": 0.45 if is_dark else 0.6,
                    "rimIntensity": 0.95 if is_dark else 0.75,
                },
            },
            "props": scene_props,
            "camera": camera,
            "tracks": tracks_out,
            "dialogue": dialogues_out,
            "castVisible": cast_vis,
        }
        if xray_out:
            scene_obj["xray"] = xray_out
        scenes_out.append(scene_obj)

    video_json = {
        "meta": {
            "title": raw.get("title") or idea.get("concept", "Episódio 2.5D"),
            "width": width,
            "height": height,
            "fps": 30,
            "backgroundColor": scenes_out[0]["environment"]["backgroundColor"] if scenes_out else "#9cc8e6",
            "fog": {"color": "#9cc8e6", "density": 0.007},
            "cameraMode": "perspective",
            "shading": "toon",
        },
        "narrator": {
            "name": "Narrador" if lang.startswith("pt") else "Narrator",
            "voiceId": voices["narrator"]["voiceId"],
            "edgeVoice": voices["narrator"]["edgeVoice"],
        },
        "assets": {
            "characters": characters_assets,
            "textures": {},
            "props": props_assets,
            "audio": {"bgm": schema["defaultBgm"]},
        },
        "cast": cast,
        "scenes": scenes_out,
    }

    metadata = {
        "slug": idea["slug"],
        "lang": lang,
        "aspect": aspect,
        "title": raw.get("youtube_title") or video_json["meta"]["title"],
        "alt_titles": raw.get("alt_titles") or [],
        "thumbnail_text": raw.get("thumbnail_text") or "DIA 1 VS DIA 30",
        "description": raw.get("youtube_description") or "",
        "tags": raw.get("youtube_tags") or [],
        "hashtags": raw.get("hashtags") or ["#shorts", "#animacao"],
    }
    return video_json, metadata


def generate_episode(idea: dict[str, Any], aspect: str = "9:16") -> tuple[Path, Path]:
    schema = load_schema()
    lang = idea.get("lang", "pt-BR")
    lang_label = "Português do Brasil natural e dinâmico" if lang.startswith("pt") else "punchy American English"
    channel_brand = "E se..." if lang.startswith("pt") else "What if..."
    is_short = aspect == "9:16"
    target_scenes = 4 if is_short else 6

    log_line("EPISODE_WRITER", f"Escrevendo roteiro 2.5D ({aspect}, {lang}) para '{idea['concept']}'...")

    insights_block = ""
    insights_path = DATA_DIR / "analyst_insights.json"
    if insights_path.exists():
        try:
            ins = json.loads(insights_path.read_text(encoding="utf-8"))
            insights_block = (
                "\nDIRETRIZES DO AGENTE ANALISTA (aplicar neste roteiro):\n"
                f"- Padrões vencedores: {json.dumps(ins.get('winning_patterns', []), ensure_ascii=False)}\n"
                f"- Evitar: {json.dumps(ins.get('avoid_patterns', []), ensure_ascii=False)}\n"
                f"- Foco: {ins.get('next_week_directives', '')}\n"
            )
        except Exception:
            pass

    style = idea.get("style", "what_if")
    if style == "real_stories":
        style_rules = (
            f'1. Crie exatamente {target_scenes} cenas contando essa HISTÓRIA REAL ABSURDA em 4 atos cinematográficos '
            '(ex: "O GOLPE" -> "O PLANO" -> "A MALA DE DINHEIRO" -> "6 MESES DEPOIS").\n'
            '2. A PRIMEIRA fala da cena 1 (narrator) DEVE abrir imediatamente com o gancho chocante sem introdução '
            '(ex: "Esse homem vendeu a Torre Eiffel que nem era dele por uma mala de dinheiro... e voltou 6 meses depois para vender de novo!").\n'
            '3. Use os personagens (leo, max, sofia, agente) encenando os papéis da história real (ex: agente como golpista/autoridade, leo como comprador/protagonista) com falas curtas e dramáticas.'
        )
    elif style == "survival":
        style_rules = (
            f'1. Crie exatamente {target_scenes} cenas no estilo "COMO SOBREVIVER": '
            'Cena 1 (PERIGO IMINENTE), Cena 2 (O ERRO QUE TE MATA), Cena 3 (O JEITO CERTO), Cena 4 (O SEGREDO PARA SAIR VIVO).\n'
            '2. A PRIMEIRA fala da cena 1 (narrator) deve jogar o espectador direto na emergência (ex: "O cabo do elevador acabou de arrebentar. Você tem 3 segundos para não morrer!").\n'
            '3. Use Léo como a pessoa na situação de perigo e Max/Sofia reagindo ou testando a técnica.'
        )
    elif style == "versus":
        style_rules = (
            f'1. Crie exatamente {target_scenes} cenas simulando a batalha em 4 rounds: '
            'Cena 1 (ROUND 1: O CONFRONTO), Cena 2 (ROUND 2: O CAOS), Cena 3 (ROUND 3: A VIRADA), Cena 4 (VENCEDOR FINAL).\n'
            '2. A PRIMEIRA fala da cena 1 (narrator) deve anunciar a batalha imediatamente com energia de narrador de luta e terminar com uma pergunta provocativa para gerar guerra nos comentários!\n'
            '3. Use Léo e Max debatendo quem vai vencer enquanto a simulação acontece.'
        )
    elif style == "body_science":
        style_rules = (
            f'1. Crie exatamente {target_scenes} cenas mostrando a evolução no corpo humano em linha do tempo EXATA '
            '(ex: label="SEGUNDO 1", label="MINUTO 1", label="MINUTO 10", label="HORA 1" — ou "HORA 1", "HORA 6", "HORA 24", "DIA 3").\n'
            '2. TODAS as falas em `dialogue` DEVEM usar `characterId: "narrator"` (100% narração em off limpa e envolvente, SEM diálogos infantis entre personagens!).\n'
            '3. A Cena 1 deve abrir EXATAMENTE com a pergunta + o 1º marco de tempo (ex: "O que aconteceria se você bebesse ácido? Segundo 1: assim que encosta na boca...").\n'
            '4. Use `"castVisible": ["leo"]` em todas as cenas e defina `"characterExpression"` e `"characterAction"` em CADA cena para mostrar a degradação física REAL do Léo: '
            'Cena 1 (`"characterExpression": "neutral"`), Cena 2 (`"characterExpression": "sick"`), Cena 3 (`"characterExpression": "pain"`), '
            'Cena 4 (`"characterExpression": "dead"`, `"characterAction": "collapse"` se o cenário for letal/extremo, ou `"pain"`/`"sick"` se sobreviver).\n'
            '5. OBRIGATÓRIO: Nas Cenas 2 e 3, inclua o campo `"xray"` na cena para mostrar o RAIO-X INTERNO animado dos órgãos do corpo! '
            'Formato de `"xray"`: `{"liquidColor": "#39ff14", "targetOrgan": "stomach"|"brain"|"heart"|"lungs"|"kidneys", "effect": "burn"|"dehydrate"|"overdrive"|"freeze", "label": "RAIO-X: ESTÔMAGO"}`.'
        )
    elif style == "business":
        style_rules = (
            f'1. Crie exatamente {target_scenes} cenas contando uma JOGADA BILIONÁRIA ou FRACASSO CORPORATIVO REAL '
            '(ex: "A REUNIÃO" -> "A RECUSA" -> "A VIRADA" -> "BILHÕES PERDIDOS").\n'
            '2. A PRIMEIRA fala da cena 1 (narrator) deve abrir com o número bilionário absurdo sem enrolação '
            '(ex: "Em 2000, o dono da Blockbuster riu na cara da Netflix... e recusou comprar a empresa por 50 milhões!").\n'
            '3. Use Agente (executivo de terno) e Léo/Max encenando a negociação com falas curtas e impactantes.'
        )
    else:
        style_rules = (
            f'1. Crie exatamente {target_scenes} cenas com escalada exponencial (ex: DIA 1 -> DIA 5 -> DIA 15 -> DIA 30 com plot twist ou pergunta final que gera comentários).\n'
            '2. A PRIMEIRA fala da cena 1 (narrator) deve prender a atenção nos primeiros 2 segundos sem "olá pessoal".'
        )

    prompt = f"""
Você é o Agente Roteirista e Diretor do canal viral "{channel_brand}" de animações cartoon 2.5D no YouTube e Instagram Reels.
Escreva um episódio completo em {lang_label} sobre esta ideia:
- Conceito: {idea['concept']}
- Hook inicial: {idea.get('hook', '')}
- Arco narrativo: {json.dumps(idea.get('escalation_arc', []), ensure_ascii=False)}
{insights_block}

REGRAS DE RETENÇÃO (CRÍTICO):
{style_rules}
- Cada cena deve ter 2 a 3 falas CURTAS e dinâmicas (máximo 16-22 palavras por fala) para o vídeo total ficar em torno de {"48 a 65 segundos (Short/Reels perfeito)" if is_short else "2 a 3 minutos"}.
- Use APENAS estes personagens em `characterId` e `castVisible`:
   - `narrator` (narrador em off, não entra em castVisible)
   - `leo` (protagonista)
   - `max` (amigo / vítima / testemunha)
   - `sofia` (amiga / especialista / cúmplice)
   - `agente` (agente / golpista de terno / autoridade)
5. Use APENAS estes `theme` (OBRIGATÓRIO escolher o cenário que COMBINA EXATAMENTE com o local da história — NUNCA use rua/padaria para lugares fechados ou natureza!):
   - `underground` (debaixo da terra, caixão, caverna, túnel, bunker)
   - `elevator` (dentro de um elevador)
   - `ocean` (mar aberto, naufrágio, tubarão, ilha)
   - `forest` (floresta, selva, mata, acampamento)
   - `office` (escritório, reunião de negócios, banco, empresa)
   - `hospital` (hospital, clínica, corpo humano, laboratório médico)
   - `bedroom_lab` (quarto, casa, laboratório)
   - `park`, `day_street`, `night_street`, `downtown`, `night`, `reactor`, `fountain`
6. Use APENAS estes `props`: ["banco_praca", "dinheiro_maleta", "mesa_lab", "reator_azul"]
7. Use APENAS estas `expression`: {json.dumps(schema['characterOptions']['expression'])}
8. Use APENAS estas `action`: ["talk", "point", "walk", "collapse"]

Responda EXCLUSIVAMENTE em JSON válido neste formato:
{{
  "title": "Título interno do episódio",
  "youtube_title": "Título viral curto (<65 chars) com altíssimo CTR",
  "alt_titles": ["Opção 2", "Opção 3"],
  "thumbnail_text": "TEXTO CURTO DE 3 A 4 PALAVRAS EM CAIXA ALTA",
  "youtube_description": "Descrição curta otimizada com pergunta para comentários",
  "youtube_tags": ["tag1", "tag2", "tag3", "tag4", "tag5"],
  "hashtags": ["#shorts", "#animacao", "#historia"],
  "scenes": [
    {{
      "label": "DIA 1",
      "sublabel": "O INÍCIO",
      "theme": "park",
      "props": ["banco_praca"],
      "castVisible": ["leo", "max"],
      "dialogue": [
        {{"characterId": "narrator", "text": "Fala curta de gancho..."}},
        {{"characterId": "leo", "expression": "surprised", "action": "point", "text": "Fala do Léo!"}},
        {{"characterId": "max", "expression": "happy", "action": "talk", "text": "Reação do Max!"}}
      ]
    }}
  ]
}}
"""
    raw = call_gemini_json(prompt, temperature=0.85)
    video_json, metadata = sanitize_episode(raw, idea, aspect, schema)

    proj_dir = PROJECTS_DIR / idea["slug"]
    proj_dir.mkdir(parents=True, exist_ok=True)
    video_path = proj_dir / "video.json"
    meta_path = proj_dir / "metadata.json"

    video_path.write_text(json.dumps(video_json, indent=2, ensure_ascii=False), encoding="utf-8")
    meta_path.write_text(json.dumps(metadata, indent=2, ensure_ascii=False), encoding="utf-8")

    total_lines = sum(len(s["dialogue"]) for s in video_json["scenes"])
    log_line(
        "EPISODE_WRITER",
        f"Salvo {video_path.name} ({len(video_json['scenes'])} cenas, {total_lines} falas) + metadata.json",
    )
    return video_path, meta_path


def main() -> int:
    parser = argparse.ArgumentParser(description="Agente Roteirista & Diretor JSON")
    parser.add_argument("--idea-file", default=str(DATA_DIR / "last_idea.json"))
    parser.add_argument("--aspect", default="9:16", choices=["9:16", "16:9"])
    args = parser.parse_args()

    idea = json.loads(Path(args.idea_file).read_text(encoding="utf-8-sig"))
    if "slug" not in idea:
        idea["slug"] = slugify(idea.get("concept", "episodio"))
    generate_episode(idea, aspect=args.aspect)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
