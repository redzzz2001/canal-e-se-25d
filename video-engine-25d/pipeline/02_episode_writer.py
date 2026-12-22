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
            "position": [-0.72, 0, 0.9],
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
            "position": [0.72, 0, 0.9],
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
            "position": [0.78, 0, 0.75],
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
            "position": [0.82, 0, 0.65],
            "rotationY": 0,
        },
    ]
    return characters_assets, cast


def _safe_hex(val: Any, default: str) -> str:
    s = str(val or "").strip()
    if len(s) == 7 and s.startswith("#") and all(c in "0123456789abcdefABCDEF" for c in s[1:]):
        return s
    return default


def _sanitize_custom_scene(raw_cs: Any) -> dict[str, Any] | None:
    if not isinstance(raw_cs, dict):
        return None
    raw_objs = raw_cs.get("objects")
    if not isinstance(raw_objs, list) or len(raw_objs) == 0:
        return None
    valid_shapes = {"box", "cylinder", "sphere", "cone"}
    objs_out = []
    for item in raw_objs[:16]:
        if not isinstance(item, dict):
            continue
        shape = str(item.get("shape", "box")).lower()
        if shape not in valid_shapes:
            shape = "box"
        raw_size = item.get("size") if isinstance(item.get("size"), list) and len(item.get("size")) == 3 else [1.2, 1.2, 1.2]
        raw_pos = item.get("pos") if isinstance(item.get("pos"), list) and len(item.get("pos")) == 3 else [0.0, 1.0, -2.5]
        try:
            sw = max(0.2, min(12.0, float(raw_size[0])))
            sh = max(0.2, min(10.0, float(raw_size[1])))
            sd = max(0.2, min(6.0, float(raw_size[2])))
            px = max(-7.5, min(7.5, float(raw_pos[0])))
            py = max(0.0, min(8.0, float(raw_pos[1])))
            pz = max(-6.5, min(-1.3, float(raw_pos[2])))
        except Exception:
            continue
        obj_clean: dict[str, Any] = {
            "shape": shape,
            "pos": [round(px, 2), round(py, 2), round(pz, 2)],
            "size": [round(sw, 2), round(sh, 2), round(sd, 2)],
            "color": _safe_hex(item.get("color"), "#64748b"),
        }
        if item.get("emissive"):
            em = _safe_hex(item.get("emissive"), "")
            if em:
                obj_clean["emissive"] = em
        if item.get("label"):
            obj_clean["label"] = str(item.get("label"))[:18]
        valid_textures = {
            "wood_fence", "red_brick", "stone_wall", "grass_lush", "dark_wood",
            "marble", "concrete_wall", "gold_metal", "tile_blue", "fabric", "sand", "leaves",
        }
        if item.get("texture") and str(item.get("texture")).lower() in valid_textures:
            obj_clean["texture"] = str(item.get("texture")).lower()
        objs_out.append(obj_clean)
    if not objs_out:
        return None
    return {
        "skyColor": _safe_hex(raw_cs.get("skyColor"), "#87ceeb"),
        "floorColor": _safe_hex(raw_cs.get("floorColor"), "#475569"),
        "wallColor": _safe_hex(raw_cs.get("wallColor"), "#334155"),
        "hasBackWall": bool(raw_cs.get("hasBackWall", False)),
        "objects": objs_out,
    }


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
        # Evita temas vazios ("fountain"/"reactor") e força variedade de cenários entre as cenas!
        banned_blank = {"fountain", "reactor", "studio"}
        theme = sc.get("theme", "park")
        if theme not in supported_themes or theme in banned_blank:
            fallback_cycle = ["park", "downtown", "day_street", "night_street"]
            theme = fallback_cycle[(idx - 1) % len(fallback_cycle)]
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

        # Cast visible (garante que TODOS os personagens com fala apareçam na tela!)
        is_cutaway = idea.get("style") == "how_its_made" or isinstance(sc.get("cutaway3d"), dict)
        if is_cutaway:
            cast_vis = []
        else:
            cast_vis = []
            for c in (sc.get("castVisible") or []):
                if c in valid_cast_ids and c not in cast_vis:
                    cast_vis.append(c)
            for line in (sc.get("dialogue") or []):
                cid = line.get("characterId")
                if cid in valid_cast_ids and cid not in cast_vis:
                    cast_vis.append(cid)
            if not cast_vis:
                cast_vis = ["leo", "max"]
            cast_vis = cast_vis[:3]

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

        # Auto-enquadramento seguro 9:16: posiciona todos os personagens visíveis DENTRO do quadro!
        if not is_cutaway and cast_vis:
            if len(cast_vis) == 1:
                slot_xs = [0.0]
            elif len(cast_vis) == 2:
                slot_xs = [-0.68, 0.68]
            else:
                slot_xs = [-0.90, 0.0, 0.90]
            for c_idx, cid in enumerate(cast_vis):
                sx = slot_xs[min(c_idx, len(slot_xs) - 1)]
                sz = 0.85 if c_idx != 1 or len(cast_vis) != 3 else 0.55
                tracks_out.insert(
                    0,
                    {
                        "time": 0.0,
                        "target": cid,
                        "duration": 99.0,
                        "fromPos": [sx, 0.0, sz],
                        "toPos": [sx, 0.0, sz],
                        "flipX": sx > 0.1,
                    },
                )

        # Optional yellow pill badge for NESSA CIDADE (magic_city)
        badge_txt = sc.get("badgeText")
        if badge_txt and idea.get("style") == "magic_city":
            tracks_out.append(
                {
                    "type": "title",
                    "time": 1.2,
                    "duration": max(2.5, scene_dur - 1.8),
                    "text": str(badge_txt).upper()[:24],
                }
            )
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

        # Dynamic Cinematic Camera Choreography (5 cozy camera styles rotated across scenes!)
        cam_z = 9.6 if aspect == "9:16" else 6.8
        if is_cutaway:
            camera = [
                {"time": 0.0, "pos": [0.4, 5.0, 7.2], "lookAt": [0.0, -0.5, -0.3], "fov": 42, "easing": "easeInOutCubic"},
                {"time": round(scene_dur * 0.45, 2), "pos": [-1.4, 4.4, 6.4], "lookAt": [0.0, -0.6, -0.2], "fov": 39, "easing": "easeInOutCubic"},
                {"time": round(scene_dur * 0.80, 2), "pos": [1.3, 4.3, 6.3], "lookAt": [0.0, -0.6, -0.2], "fov": 39, "easing": "easeInOutCubic"},
                {"time": scene_dur, "pos": [0.2, 4.8, 6.9], "lookAt": [0.0, -0.5, -0.3], "fov": 41, "easing": "easeOutCubic"},
            ]
        else:
            cam_styles = ["wide_pan", "dolly_zoom", "close_up", "hero_low", "dynamic_arc"]
            c_style = str(sc.get("cameraStyle") or "").lower()
            if c_style not in cam_styles:
                c_style = cam_styles[(idx - 1) % len(cam_styles)]

            if c_style == "dolly_zoom":
                camera = [
                    {"time": 0.0, "pos": [0.0, 2.05, cam_z + 0.6], "lookAt": [0.0, 1.35, 0.7], "fov": 40, "easing": "easeInOutCubic"},
                    {"time": round(scene_dur * 0.55, 2), "pos": [-0.25, 1.78, cam_z - 1.3], "lookAt": [-0.15, 1.42, 0.8], "fov": 36, "easing": "easeInOutCubic"},
                    {"time": scene_dur, "pos": [0.2, 1.82, cam_z - 1.6], "lookAt": [0.0, 1.4, 0.8], "fov": 35, "easing": "easeOutCubic"},
                ]
            elif c_style == "close_up":
                camera = [
                    {"time": 0.0, "pos": [-0.35, 1.85, cam_z - 1.2], "lookAt": [-0.25, 1.45, 0.85], "fov": 37, "easing": "easeInOutCubic"},
                    {"time": round(scene_dur * 0.5, 2), "pos": [0.35, 1.85, cam_z - 1.2], "lookAt": [0.25, 1.45, 0.85], "fov": 37, "easing": "easeInOutCubic"},
                    {"time": scene_dur, "pos": [0.0, 1.9, cam_z - 0.8], "lookAt": [0.0, 1.4, 0.85], "fov": 38, "easing": "easeOutCubic"},
                ]
            elif c_style == "hero_low":
                camera = [
                    {"time": 0.0, "pos": [0.0, 1.35, cam_z - 0.2], "lookAt": [0.0, 1.65, 0.7], "fov": 40, "easing": "easeInOutCubic"},
                    {"time": round(scene_dur * 0.5, 2), "pos": [0.45, 1.55, cam_z - 1.1], "lookAt": [0.0, 1.55, 0.7], "fov": 37, "easing": "easeInOutCubic"},
                    {"time": scene_dur, "pos": [-0.35, 1.9, cam_z - 0.6], "lookAt": [0.0, 1.45, 0.7], "fov": 39, "easing": "easeOutCubic"},
                ]
            else:
                camera = [
                    {"time": 0.0, "pos": [-0.45, 2.05, cam_z], "lookAt": [0.0, 1.35, 0.6], "fov": 39, "easing": "easeInOutCubic"},
                    {"time": round(scene_dur * 0.45, 2), "pos": [0.45, 1.85, cam_z - 1.0], "lookAt": [0.1, 1.35, 0.75], "fov": 37, "easing": "easeInOutCubic"},
                    {"time": scene_dur, "pos": [0.0, 1.95, cam_z - 0.4], "lookAt": [0.0, 1.38, 0.75], "fov": 39, "easing": "easeOutCubic"},
                ]

        is_dark = theme in {"night", "night_street", "bedroom_lab", "reactor", "underground", "elevator"}
        custom_scene = _sanitize_custom_scene(sc.get("customScene"))
        env_bg = custom_scene["skyColor"] if custom_scene else bg
        env_obj: dict[str, Any] = {
            "theme": theme,
            "backgroundColor": env_bg,
            "fog": {"color": env_bg, "density": 0.008 if is_dark else 0.006},
            "lights": {
                "keyIntensity": 1.35 if is_dark else 1.9,
                "fillIntensity": 0.45 if is_dark else 0.6,
                "rimIntensity": 0.95 if is_dark else 0.75,
            },
        }
        if custom_scene:
            env_obj["customScene"] = custom_scene
        if isinstance(sc.get("cutaway3d"), dict):
            env_obj["cutaway3d"] = sc["cutaway3d"]
        if sc.get("magicEffect") in {"rope", "confetti", "balloon"}:
            env_obj["magicEffect"] = sc["magicEffect"]
        elif idea.get("style") == "magic_city":
            concept_low = str(idea.get("concept", "")).lower()
            if idx == len(raw_scenes):
                env_obj["magicEffect"] = "confetti"
            elif "corda" in concept_low or "promessa" in concept_low:
                env_obj["magicEffect"] = "rope"
            elif "balao" in concept_low or "balão" in concept_low or "segredo" in concept_low:
                env_obj["magicEffect"] = "balloon"

        # ZERO telas pretas de transição com nome! Vídeo começa direto na ação no segundo 0.00!
        scene_obj: dict[str, Any] = {
            "id": f"cena_{idx}",
            "duration": scene_dur,
            "environment": env_obj,
            "props": [] if custom_scene else scene_props,
            "camera": camera,
            "tracks": tracks_out,
            "dialogue": dialogues_out,
            "castVisible": cast_vis,
        }
        if xray_out:
            scene_obj["xray"] = xray_out
        scenes_out.append(scene_obj)

    is_magic_city = idea.get("style") == "magic_city"
    bgm_cfg = schema["defaultBgm"]
    if is_magic_city:
        numbers_bgm = DATA_DIR.parent / "engine" / "assets" / "audio" / "bgm_numbers.mp3"
        if numbers_bgm.exists():
            bgm_cfg = {"path": "/assets/audio/bgm_numbers.mp3", "volume": 0.24}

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
            "subtitleChunkSize": 1 if (idea.get("style") in {"how_its_made", "magic_city"}) else 3,
            "subtitleStyle": "magic_city" if is_magic_city else ("cutaway" if idea.get("style") == "how_its_made" else "default"),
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
            "audio": {"bgm": bgm_cfg},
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
            '(ex: "A APOSTA MALUCA" -> "O PLANO" -> "A VIRADA REAL" -> "O RESULTADO HISTÓRICO").\n'
            '2. A PRIMEIRA fala da cena 1 (narrator) DEVE abrir imediatamente com o fato real mais chocante sem introdução '
            '(ex: "Em 1989, a Pepsi trocou refrigerante por 17 submarinos de guerra... e virou a 6ª maior marinha do planeta!").\n'
            '3. EVITE palavras sensíveis no título como "roubou", "matou", "golpe" ou "crime" (o algoritmo de Shorts trava alcance). Prefira feitos reais absurdos, trocas malucas, sobreviventes reais e erros históricos de bilhões.\n'
            '4. Mantenha o vídeo curto (45 a 58 segundos no total) usando os personagens (leo, max, sofia, agente) com falas curtas e dramáticas.'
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
    elif style == "magic_city":
        style_rules = (
            f'1. Crie exatamente {target_scenes} cenas no estilo fábula viral "NESSA CIDADE..." (48 a 56 segundos no total, emocionante e viciante!):\n'
            '   - Cena 1 (A REGRA): A PRIMEIRA fala DEVE começar EXATAMENTE com "Nessa cidade, ..." apresentando a regra mágica/absurda de forma cristalina (ex: "Nessa cidade, cada promessa te prende numa corda na pessoa que você prometeu, e ela só se solta quando a promessa é cumprida!").\n'
            '   - Cena 2 (O PROTAGONISTA): Apresente Léo em uma situação difícil por causa da regra, sendo zoado ou desacreditado por todos. Inclua `"badgeText"` curto em MAIÚSCULO (ex: "PRESO NA CORDA!", "PIOR DA CIDADE").\n'
            '   - Cena 3 (A CRISE): Um perigo ou reviravolta gigante acontece na cidade e ninguém consegue resolver.\n'
            '   - Cena 4 (VIRADA HEROICA): O que parecia o maior problema do Léo vira a solução genial que salva o dia, e todo mundo comemora! Inclua `"badgeText": "HERÓI!"` e termine com uma pergunta rápida ("Você viveria nessa cidade?").\n'
            '2. TODAS as falas em `dialogue` DEVEM usar `characterId: "narrator"` (100% narração fluida em off, SEM diálogos cortados!).\n'
            '3. Use `"castVisible"` com `["leo", "max"]` ou `["leo", "sofia"]` e defina `"characterExpression"` em cada cena (`neutral` -> `sad`/`sick` -> `surprised`/`pain` -> `happy`).'
        )
    elif style == "how_its_made":
        style_rules = (
            f'1. Crie exatamente {target_scenes} cenas no estilo 3D LOW-POLY EM CORTE ("COMO É FEITO"): '
            'Cena 1 (ETAPA 1: A BASE / ESCAVAÇÃO), Cena 2 (ETAPA 2: A ESTRUTURA POR DENTRO), Cena 3 (O PROBLEMA SE FIZER ERRADO), Cena 4 (A SOLUÇÃO / RESULTADO FINAL).\n'
            '2. TODAS as falas em `dialogue` DEVEM usar `characterId: "narrator"` (100% narração curiosa, direta e rápida, SEM personagens 2D!).\n'
            '3. A Cena 1 deve abrir imediatamente explicando o passo 1 sem enrolação (ex: "Para construir uma piscina de verdade, primeiro você precisa cavar um buraco gigante no quintal...").\n'
            '4. OBRIGATÓRIO: Em CADA cena, inclua o objeto `"cutaway3d"` com `"backdrop": "backyard"`, `"pitWidth": 4.8`, `"pitDepth": 3.6`, `"pitHeight": 2.2`, `"digParticles": true` (na cena de escavação), e `"parts"` (lista de peças 3D que aparecem em sequência usando `appearAt` de 0.0 a 0.85 e `anim`: `"pop"`, `"drop"`, `"fill"`, `"float"`).\n'
            '   Materiais disponíveis em `"parts"`: `"dirt"`, `"concrete"`, `"pool_tile"`, `"water_dirty"`, `"water_clean"`, `"wood"`, `"metal"`, `"white"`, ou hex `#RRGGBB`.\n'
            '   Shapes disponíveis em `"parts"`: `"box"`, `"cylinder"`, `"sphere"`, `"cone"`, `"character3d"`, `"frog"`, `"chlorinator"`.'
        )
    elif style == "business":
        style_rules = (
            f'1. Crie exatamente {target_scenes} cenas sobre uma FORTUNA ABSURDA, GOLPE GENIAL ou ERRO DE BILHÕES real '
            '(ex: "A IDEIA MALUCA" -> "TODO MUNDO RIU" -> "A VIRADA DE MILHÕES" -> "O RESULTADO ABSURDO").\n'
            '2. A PRIMEIRA fala da cena 1 (narrator) DEVE abrir nos primeiros 2 segundos com uma CIFRA GIGANTE e curiosidade extrema '
            '(ex: "Esse cara ganhou 15 milhões vendendo PEDRAS dentro de uma caixa... e as pessoas faziam fila pra comprar!").\n'
            '3. Ritmo ultra-rápido (vídeo curto de 45 a 55 segundos, sem papo corporativo chato!). Use Agente (de terno) e Léo/Max encenando o choque com falas curtíssimas e termine perguntando "Você compraria ou acharia golpe?".'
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
5. CONSTRUÇÃO DE CENÁRIO PERSONALIZADO (`customScene` — OBRIGATÓRIO EM CADA CENA!):
   - VOCÊ é o cenógrafo 3D! Para CADA cena, construa o ambiente EXATO onde a história acontece usando `"customScene"` com 5 a 10 objetos 2.5D (`box`, `cylinder`, `sphere`, `cone`) posicionados ATRÁS dos personagens (`z` entre `-5.0` e `-1.6`, `x` entre `-4.5` e `4.5`, `y` = metade da altura para apoiar no chão!).
   - Exemplos: se for debaixo da terra/caixão -> chão marrom `#3b2517`, `hasBackWall: true`, vigas de madeira, montes de terra e fresta de luz; se for banco/cofre -> parede cinza, porta de cofre redonda (`cylinder`), pilhas verdes de dinheiro, placa `"COFRE"`; se for submarino/mar/vulcão/avião/Torre Eiffel/hospital -> construa os elementos visuais marcantes daquele lugar com cores hex `#RRGGBB`, luzes `"emissive"` e placas `"label"` curtas!
   - Texturas ricas disponíveis em cada objeto de `customScene.objects` (use `"texture"` para deixar o cenário lindo e aconchegante!): `"wood_fence"`, `"red_brick"`, `"stone_wall"`, `"grass_lush"`, `"dark_wood"`, `"marble"`, `"concrete_wall"`, `"gold_metal"`, `"tile_blue"`, `"fabric"`, `"sand"`, `"leaves"`.
   - Escolha também `"cameraStyle"` diferente em cada cena: `"wide_pan"`, `"dolly_zoom"`, `"close_up"`, `"hero_low"`, `"dynamic_arc"`.
   - Preencha também `"theme"` (variando entre as cenas!) dentre: `park`, `day_street`, `night_street`, `downtown`, `forest`, `ocean`, `office`, `hospital`, `underground`, `elevator`, `bedroom_lab`.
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
      "theme": "office",
      "customScene": {{
        "skyColor": "#1e293b",
        "floorColor": "#334155",
        "wallColor": "#475569",
        "hasBackWall": true,
        "objects": [
          {{"shape": "box", "pos": [0, 3.8, -4.6], "size": [3.2, 1.0, 0.2], "color": "#0f172a", "label": "BANCO CENTRAL"}},
          {{"shape": "cylinder", "pos": [0, 1.8, -4.4], "size": [2.2, 0.35, 2.2], "color": "#94a3b8"}},
          {{"shape": "box", "pos": [-2.2, 0.5, -2.5], "size": [1.4, 1.0, 1.0], "color": "#22c55e"}}
        ]
      }},
      "props": [],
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
