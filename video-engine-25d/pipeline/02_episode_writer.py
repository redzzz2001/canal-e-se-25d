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
            "type": "bean3d",
            "gender": "male",
            "skinColor": "#fff9f0",
            "hairStyle": "short",
            "hairColor": "#311b47",
            "outfit": "buttons",
            "color": "#f59e0b",
            "accentColor": "#2f6f76",
            "accessory": "cap",
            "accessoryColor": "#2dd4bf",
            "bootColor": "#5e2b5e",
            "freckles": True,
            "scale": 0.96,
        },
        "max_asset": {
            "type": "bean3d",
            "gender": "male",
            "skinColor": "#fff9f0",
            "hairStyle": "curly",
            "hairColor": "#2b2118",
            "outfit": "raincoat",
            "color": "#3b82f6",
            "accentColor": "#2b3a67",
            "accessory": "none",
            "accessoryColor": "#ef4444",
            "bootColor": "#1e293b",
            "freckles": False,
            "scale": 0.96,
        },
        "sofia_asset": {
            "type": "bean3d",
            "gender": "female",
            "skinColor": "#fff9f0",
            "hairStyle": "long",
            "hairColor": "#4a2c1d",
            "outfit": "dress",
            "color": "#ff6b9d",
            "accentColor": "#b5179e",
            "accessory": "bow",
            "accessoryColor": "#ffd166",
            "bootColor": "#d6336c",
            "freckles": False,
            "scale": 0.95,
        },
        "agente_asset": {
            "type": "bean3d",
            "gender": "male",
            "skinColor": "#fff9f0",
            "hairStyle": "short",
            "hairColor": "#1e1b24",
            "outfit": "captain",
            "color": "#1e293b",
            "accentColor": "#1e202b",
            "accessory": "glasses",
            "accessoryColor": "#111113",
            "bootColor": "#16141a",
            "freckles": False,
            "scale": 0.98,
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
            "position": [-0.56, 0, 0.9],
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
            "position": [0.56, 0, 0.9],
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
            "position": [0.58, 0, 0.78],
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
            "position": [0.58, 0, 0.70],
            "rotationY": 0,
        },
    ]
    return characters_assets, cast


def _safe_hex(val: Any, default: str) -> str:
    s = str(val or "").strip()
    if len(s) == 7 and s.startswith("#") and all(c in "0123456789abcdefABCDEF" for c in s[1:]):
        return s
    return default


def _pick_topic_worlds(topic_low: str) -> list[str]:
    """Seleciona 4 mundos 3D variados e hiper-específicos dentre os 124 mundos do worldCatalog!"""
    rules: list[tuple[tuple[str, ...], list[str]]] = [
        (("raio-x", "raio x", "radiografia", "tomografia"), ["xray_clinic", "hospital_er", "operating_room", "physics_accelerator"]),
        (("elevador", "contrapeso", "cabo de aço"), ["elevator_shaft", "construction_site", "busy_avenue", "city_rooftop"]),
        (("telhado", "telha", "calha", "tesoura", "laje", "obra", "concreto", "cimento", "casa"), ["construction_site", "attic_wooden", "suburban_neighborhood", "cozy_living_room"]),
        (("hospital", "açúcar", "acucar", "corpo", "coração", "coracao", "rim", "sangue", "médico", "medico", "doença", "pulmão"), ["hospital_er", "operating_room", "bloodstream_interior", "modern_kitchen"]),
        (("cérebro", "cerebro", "sono", "sonho", "mente", "memória", "ansiedade", "psicologia"), ["brain_mindscape", "gamer_bedroom", "dna_biotech_lab", "cozy_living_room"]),
        (("dna", "vírus", "virus", "bactéria", "bacteria", "célula", "celula", "microscópio"), ["dna_biotech_lab", "chemistry_lab", "cleanroom_chip", "hospital_er"]),
        (("espaço", "espaco", "marte", "lua", "saturno", "júpiter", "buraco negro", "foguete", "astronauta", "planeta", "sol"), ["moon_surface", "mars_colony", "space_station_interior", "black_hole_horizon"]),
        (("alien", "ovni", "ufo", "extraterrestre"), ["ufo_abduction_field", "alien_jungle_planet", "observatory_dome", "military_base"]),
        (("oceano", "abismo", "submarino", "tubarão", "tubarao", "baleia", "fundo do mar", "mariana"), ["coral_reef_underwater", "abyssal_trench", "sunken_pirate_ship", "harbor_docks"]),
        (("praia", "ilha", "surf", "mar", "farol", "navio", "barco"), ["copacabana_beach", "tropical_island", "lighthouse_cliff", "cargo_ship_deck"]),
        (("deserto", "pirâmide", "piramide", "egito", "faraó", "areia", "cacto"), ["ancient_egypt_pyramids", "sahara_desert", "canyon_red", "oasis_desert"]),
        (("castelo", "medieval", "rei", "cavaleiro", "viking", "roma"), ["medieval_castle_courtyard", "roman_colosseum", "viking_fjord", "secret_cave_crystals"]),
        (("neve", "gelo", "ártico", "artico", "antártida", "frio", "iglu", "iceberg"), ["arctic_tundra", "snowy_alps", "glacier_bay", "pine_forest"]),
        (("vulcão", "vulcao", "lava", "magma", "meteoro", "terremoto"), ["active_volcano", "lava_river_hell", "meteor_impact_crater", "canyon_red"]),
        (("tornado", "furacão", "furacao", "enchente", "tempestade"), ["tornado_alley", "flooded_street", "weather_station", "suburban_neighborhood"]),
        (("floresta", "selva", "mata", "abrigo", "acampar", "urso", "amazônia", "amazonia"), ["pine_forest", "tropical_jungle", "lumberjack_camp", "mountain_lake"]),
        (("fazenda", "pato", "vaca", "trator", "milho", "abelha", "mel", "roça", "quintal"), ["sunny_farm", "cozy_backyard", "windmill_farm", "bee_apiary"]),
        (("dinheiro", "banco", "cofre", "ouro", "bilionário", "milionário", "mansão", "rico", "fortuna"), ["bank_vault_room", "luxury_beverly_hills", "executive_office", "neon_cyber_street"]),
        (("carro", "ferrari", "motor", "corrida", "caminhão", "trânsito", "polícia", "moto"), ["race_track_pit", "busy_avenue", "car_assembly_line", "highway_bridge"]),
        (("avião", "aviao", "aeroporto", "helicóptero", "turbina", "jato"), ["airport_runway", "city_rooftop", "weather_station", "physics_accelerator"]),
        (("trem", "metrô", "ferrovia"), ["train_station", "steel_foundry", "busy_avenue", "european_plaza"]),
        (("prisão", "prisao", "cadeia", "juiz", "tribunal"), ["prison_cell", "courtroom", "rainy_night_alley", "military_base"]),
        (("ia", "robô", "robo", "computador", "hacker", "internet", "servidor"), ["server_datacenter", "robotics_factory", "neon_cyber_street", "gamer_bedroom"]),
        (("energia", "usina", "nuclear", "solar", "barragem", "petróleo", "mina"), ["hydroelectric_dam", "solar_power_plant", "nuclear_control_room", "gold_mine_tunnel"]),
    ]
    for keywords, worlds in rules:
        if any(k in topic_low for k in keywords):
            return worlds
    # Deterministic hash rotation across rich diverse worlds so NO TWO TOPICS repeat the same background!
    diverse_pool = [
        "busy_avenue", "pine_forest", "chemistry_lab", "copacabana_beach",
        "neon_cyber_street", "sunny_farm", "medieval_castle_courtyard", "snowy_alps",
        "tokyo_crossing", "ancient_egypt_pyramids", "coral_reef_underwater", "mars_colony",
        "luxury_beverly_hills", "tropical_jungle", "robotics_factory", "canyon_red",
    ]
    h = sum(ord(c) for c in topic_low) % len(diverse_pool)
    return [diverse_pool[(h + i * 3) % len(diverse_pool)] for i in range(4)]


def _sanitize_custom_scene(raw_cs: Any, schema: dict[str, Any] | None = None) -> dict[str, Any] | None:
    if not isinstance(raw_cs, dict):
        return None
    raw_objs = raw_cs.get("objects")
    if not isinstance(raw_objs, list) or len(raw_objs) == 0:
        return None
    schema_props = set((schema or {}).get("supportedProps") or [])
    valid_shapes = {
        "box", "cylinder", "sphere", "cone",
        "supercar", "motorcycle", "bike", "castle", "mansion",
        "rocket", "planet", "volcano", "submarine", "turbine", "brain", "cash_pile",
        "sedan_car", "car", "suv_car", "taxi_car", "police_car", "pickup_truck", "water_truck",
        "dump_truck", "ambulance", "fire_truck", "school_bus", "tractor", "excavator", "bulldozer",
        "forklift", "bicycle", "helicopter", "airplane", "ufo", "train", "cargo_ship",
        "brick_block", "brick_wall", "concrete_slab", "steel_beam", "wood_plank", "roof_truss",
        "roof_tiles_panel", "rain_gutter", "scaffolding", "cement_mixer", "crane", "ladder", "gear",
        "elevator_cab", "counterweight", "hydraulic_piston", "valve_pipe", "wind_turbine", "generator",
        "bunker_hatch", "xray_machine", "hospital_bed", "microscope", "telescope", "flask_lab",
        "dna_helix", "atom_model", "heart_3d", "computer_desk", "server_rack", "radar_dish", "magnet",
        "pine_tree", "cactus", "campfire", "camping_tent", "log_cabin", "igloo", "iceberg", "tornado",
        "dog", "cow", "shark", "bear", "bee_hive", "safe_vault", "gold_bars", "diamond_giant",
        "treasure_chest", "crown_3d", "pyramid", "tnt_barrel", "bomb_cartoon", "magic_portal",
        "cauldron", "prison_bars", "traffic_light", "fire_hydrant", "coffin", "sofa", "fridge",
    } | schema_props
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

    # Guardrail contra mortes aleatórias: só permite dead/collapse se o tema for literalmente letal!
    episode_topic_low = f"{idea.get('concept', '')} {idea.get('hook', '')} {raw.get('title', '')}".lower()
    is_lethal_episode = any(
        k in episode_topic_low
        for k in ("ácido", "acido", "veneno", "morrer", "morte", "letal", "lava", "sem respirar", "espaço", "espaco", "radiação", "radiacao", "afogar", "queda", "matar", "raio")
    )

    for idx, sc in enumerate(raw_scenes, start=1):
        # Evita temas vazios ("fountain"/"reactor") e usa os 124 mundos variados coerentes com o assunto!
        banned_blank = {"fountain", "reactor", "studio"}
        theme = str(sc.get("theme", "")).strip().lower()
        if theme not in supported_themes or theme in banned_blank:
            fallback_cycle = _pick_topic_worlds(episode_topic_low)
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
            if not is_lethal_episode:
                if expr == "dead":
                    expr = "happy" if idx == len(raw_scenes) else "surprised"
                if action == "collapse":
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
        if not is_lethal_episode:
            if char_expr == "dead":
                char_expr = "happy" if idx == len(raw_scenes) else "surprised"
            if char_act == "collapse":
                char_act = "talk"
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
            eff = str(raw_xray.get("effect", "overdrive")).lower()
            if eff not in valid_effects:
                eff = "overdrive"
            concept_low = f"{idea.get('concept', '')} {idea.get('hook', '')}".lower()
            is_acid_topic = any(k in concept_low for k in ("ácido", "acido", "veneno", "tóxico", "toxico", "cloro", "alvejante"))
            is_drink_topic = any(k in concept_low for k in ("beber", "tomar", "água", "agua", "energético", "energetico", "café", "cafe", "refrigerante", "leite", "suco", "álcool", "alcool", "cerveja", "óleo", "oleo", "sal", "lava", "pimenta")) or is_acid_topic
            raw_col = raw_xray.get("liquidColor")
            col_str = str(raw_col).strip()[:20] if raw_col else ""
            show_liq = bool(raw_xray.get("showLiquid", is_drink_topic)) and is_drink_topic
            if show_liq:
                if not col_str or col_str.lower() == "none" or (col_str.lower() == "#39ff14" and not is_acid_topic):
                    if any(k in concept_low for k in ("água", "agua")):
                        col_str = "#38bdf8"
                    elif any(k in concept_low for k in ("energético", "energetico", "café", "cafe", "refrigerante", "cerveja", "óleo", "oleo")):
                        col_str = "#f59e0b"
                    elif "leite" in concept_low:
                        col_str = "#f8fafc"
                    elif any(k in concept_low for k in ("lava", "pimenta", "sangue")):
                        col_str = "#ef4444"
                    else:
                        col_str = "#38bdf8"
            else:
                col_str = None
            xray_out = {
                "showLiquid": show_liq,
                "liquidColor": col_str,
                "targetOrgan": organ,
                "effect": eff,
                "label": str(raw_xray.get("label", "RAIO-X INTERNO"))[:32],
            }

        # Dynamic Cinematic Camera Choreography (enquadramento 9:16 seguro — ZERO personagem cortado fora da tela!)
        cam_z = 10.4 if aspect == "9:16" else 6.8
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
                    {"time": 0.0, "pos": [0.0, 2.0, cam_z + 0.4], "lookAt": [0.0, 1.35, 0.7], "fov": 41, "easing": "easeInOutCubic"},
                    {"time": round(scene_dur * 0.55, 2), "pos": [-0.14, 1.85, cam_z - 0.5], "lookAt": [0.0, 1.38, 0.8], "fov": 39, "easing": "easeInOutCubic"},
                    {"time": scene_dur, "pos": [0.14, 1.88, cam_z - 0.6], "lookAt": [0.0, 1.38, 0.8], "fov": 39, "easing": "easeOutCubic"},
                ]
            elif c_style == "close_up":
                camera = [
                    {"time": 0.0, "pos": [-0.16, 1.88, cam_z - 0.4], "lookAt": [0.0, 1.4, 0.85], "fov": 40, "easing": "easeInOutCubic"},
                    {"time": round(scene_dur * 0.5, 2), "pos": [0.16, 1.88, cam_z - 0.4], "lookAt": [0.0, 1.4, 0.85], "fov": 40, "easing": "easeInOutCubic"},
                    {"time": scene_dur, "pos": [0.0, 1.92, cam_z - 0.2], "lookAt": [0.0, 1.4, 0.85], "fov": 41, "easing": "easeOutCubic"},
                ]
            elif c_style == "hero_low":
                camera = [
                    {"time": 0.0, "pos": [0.0, 1.45, cam_z], "lookAt": [0.0, 1.55, 0.7], "fov": 41, "easing": "easeInOutCubic"},
                    {"time": round(scene_dur * 0.5, 2), "pos": [0.18, 1.62, cam_z - 0.4], "lookAt": [0.0, 1.5, 0.7], "fov": 40, "easing": "easeInOutCubic"},
                    {"time": scene_dur, "pos": [-0.16, 1.85, cam_z - 0.2], "lookAt": [0.0, 1.45, 0.7], "fov": 41, "easing": "easeOutCubic"},
                ]
            else:
                camera = [
                    {"time": 0.0, "pos": [-0.18, 2.0, cam_z], "lookAt": [0.0, 1.35, 0.6], "fov": 41, "easing": "easeInOutCubic"},
                    {"time": round(scene_dur * 0.45, 2), "pos": [0.18, 1.88, cam_z - 0.4], "lookAt": [0.0, 1.35, 0.75], "fov": 40, "easing": "easeInOutCubic"},
                    {"time": scene_dur, "pos": [0.0, 1.95, cam_z - 0.2], "lookAt": [0.0, 1.38, 0.75], "fov": 41, "easing": "easeOutCubic"},
                ]

        is_dark = theme in {"night", "night_street", "bedroom_lab", "reactor", "underground", "elevator", "neon_cyber_street", "tokyo_crossing", "rainy_night_alley", "moon_surface", "black_hole_horizon", "active_volcano", "abyssal_trench", "server_datacenter", "dna_biotech_lab", "brain_mindscape"}
        custom_scene = _sanitize_custom_scene(sc.get("customScene"), schema)
        # Auto-injeta cenário 3D heroico quando o diálogo/conceito mencionar supercarro, moto, castelo, mansão, espaço, vulcão, submarino, turbina ou cérebro!
        if not custom_scene and not is_cutaway:
            sc_text = f"{idea.get('concept', '')} " + " ".join(str(d.get("text", "")) for d in dialogues_out)
            tl = sc_text.lower()
            auto_objs = []
            sky_c, flr_c = "#47a9ff", "#475569"
            if any(k in tl for k in ("supercarro", "ferrari", "lamborghini", "bugatti", "carro de luxo", "carro esportivo")):
                auto_objs.append({"shape": "supercar", "pos": [0.0, 0.0, -1.8], "size": [2.6, 1.0, 1.2], "color": "#ef4444"})
                flr_c = "#334155"
            elif any(k in tl for k in ("moto", "grau", "bike", "bicicleta")):
                auto_objs.append({"shape": "motorcycle", "pos": [0.0, 0.0, -1.7], "size": [1.8, 1.1, 0.8], "color": "#f97316"})
                flr_c = "#334155"
            elif any(k in tl for k in ("castelo", "medieval", "fortaleza", "rei", "torre")):
                auto_objs.append({"shape": "castle", "pos": [0.0, 0.0, -3.2], "size": [3.2, 3.0, 1.8], "color": "#94a3b8"})
                flr_c = "#4d7c0f"
            elif any(k in tl for k in ("mansão", "mansao", "milionário", "milionario", "bilionário", "bilionario", "rico", "milhão", "milhao")):
                auto_objs.append({"shape": "mansion", "pos": [0.0, 0.0, -3.4], "size": [3.6, 2.8, 1.8], "color": "#f8fafc"})
                auto_objs.append({"shape": "cash_pile", "pos": [-1.2, 0.0, -1.5], "size": [1.2, 1.0, 0.8], "color": "#22c55e"})
                flr_c = "#15803d"
            elif any(k in tl for k in ("espaço", "espaco", "netuno", "júpiter", "jupiter", "saturno", "buraco negro", "foguete", "planeta", "astronauta")):
                sky_c, flr_c = "#090d24", "#1e1b4b"
                auto_objs.append({"shape": "planet", "pos": [0.6, 1.4, -3.5], "size": [2.2, 2.2, 2.2], "color": "#38bdf8"})
                auto_objs.append({"shape": "rocket", "pos": [-0.9, 0.2, -2.4], "size": [1.0, 2.4, 1.0], "color": "#f8fafc"})
            elif any(k in tl for k in ("vulcão", "vulcao", "lava", "magma")):
                sky_c, flr_c = "#2b1010", "#3f3f46"
                auto_objs.append({"shape": "volcano", "pos": [0.0, 0.0, -3.4], "size": [3.5, 2.8, 3.5], "color": "#57534e"})
            elif any(k in tl for k in ("submarino", "oceano", "abismo", "fundo do mar")):
                sky_c, flr_c = "#082f49", "#0c4a6e"
                auto_objs.append({"shape": "submarine", "pos": [0.0, 0.4, -2.4], "size": [2.6, 1.4, 1.2], "color": "#facc15"})
            elif any(k in tl for k in ("turbina", "avião", "aviao", "motor", "engrenagem")):
                sky_c, flr_c = "#1e293b", "#334155"
                auto_objs.append({"shape": "turbine", "pos": [0.0, 0.3, -2.2], "size": [2.0, 1.8, 1.8], "color": "#94a3b8"})
            elif any(k in tl for k in ("cérebro", "cerebro", "paralisia do sono", "mente", "déjà vu", "deja vu")):
                sky_c, flr_c = "#0f172a", "#1e1b4b"
                auto_objs.append({"shape": "brain", "pos": [0.0, 0.4, -2.2], "size": [1.6, 1.6, 1.6], "color": "#f472b6"})
            if auto_objs:
                custom_scene = {"skyColor": sky_c, "floorColor": flr_c, "wallColor": "#1e293b", "hasBackWall": False, "objects": auto_objs}
        env_bg = bg if theme in theme_bgs else (custom_scene["skyColor"] if custom_scene else bg)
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
            "shading": "bean3d",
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


def _generate_viral_cutaway_episode(idea: dict[str, Any], aspect: str, schema: dict[str, Any]) -> tuple[Path, Path]:
    """Gera episódio 100% no padrão SKILL_VIDEO_VIRAL_CUTAWAY.md usando motor_v4 (viral_cutaway + Feijãozinho 3D)."""
    import datetime
    lang = idea.get("lang", "pt-BR")
    width, height = (1080, 1920) if aspect == "9:16" else (1920, 1080)
    voices = schema["defaultVoices"].get(lang, schema["defaultVoices"]["pt-BR"])

    log_line("EPISODE_WRITER", f"[MOTOR v4 CUTAWAY] Escrevendo episódio viral de 10 blocos para '{idea['concept']}'...")

    judge_cutaway = ""
    insights_path = DATA_DIR / "analyst_insights.json"
    if insights_path.exists():
        try:
            ins = json.loads(insights_path.read_text(encoding="utf-8"))
            ch_order = (ins.get("per_channel") or {}).get("COMO É FEITO", "")
            judge_cutaway = (
                "\nORDENS OBRIGATÓRIAS DO JUIZ (APLICAR NESTE EPISÓDIO):\n"
                f"- Padrões vencedores: {json.dumps(ins.get('winning_patterns', []), ensure_ascii=False)}\n"
                f"- Evitar: {json.dumps(ins.get('avoid_patterns', []), ensure_ascii=False)}\n"
                f"- Foco da rede: {ins.get('next_week_directives', '')}\n"
                + (f"- ORDEM ESPECÍFICA PARA COMO É FEITO: {ch_order}\n" if ch_order else "")
            )
        except Exception:
            pass

    prompt = f"""
Você é o Diretor do canal viral "COMO É FEITO" (Shorts 9:16, 55s a 70s) no estilo diorama 3D cel-shaded em corte transversal com Feijãozinho 3D (inspirado em "Cave um buraco, encha de água e tenha uma fazenda de patos").

Escreva um episódio COMPLETO em Português do Brasil sobre:
- Conceito: {idea['concept']}
- Hook inicial: {idea.get('hook', '')}
{judge_cutaway}

REGRAS OBRIGATÓRIAS DA SKILL VIRAL CUTAWAY:
1. EXATAMENTE 10 blocos contínuos em UM ÚNICO CENÁRIO VIVO (Problema → Solução de Engenharia → Recompensa Visual):
   - Bloco 1 (Gancho): ação física simples + promessa desejável nos primeiros 3s (2ª pessoa: "você cava...").
   - Bloco 2 (Problema #1): o jeito ingênuo falha (seca/vaza/quebra). Conector: "Só que no dia seguinte..."
   - Bloco 3 (Solução #1): solução prática de engenharia + peça entra no lugar. Conector: "Então você..."
   - Bloco 4 (Recompensa #1): o resultado chega na tela animado.
   - Bloco 5 (Problema #2 - Caos): consequência engraçada do sucesso (suja/entope/superlota). Conector: "Aí começa a..."
   - Bloco 6 (Solução #2 + Custo): equipamento + economia real com contraste `R$ 312 → R$ 0` (ou valor similar). Conector: "Pra não pagar caro..."
   - Bloco 7 (Camada Extra): ecossistema/aproveitamento com medida real (ex: `250 LITROS`, `1 METRO`).
   - Bloco 8 (Virada Noturna & Ameaça): céu vira NOITE + ameaça (frio/predador/falta de luz) + truque genial. Conector: "Mas de noite vem o perigo..."
   - Bloco 9 (Salto de Tempo & Ciclo): amanhece + evolução (`28 DIAS DEPOIS...`) + sistema autossuficiente.
   - Bloco 10 (Grande Final): sistema completo funcionando + colheita/recompensa diária!
2. Cada bloco DEVE ter entre 12 e 16 palavras (curto, direto, ritmo rápido, 2ª pessoa!).
3. Para cada bloco, escolha:
   - `backdrop` (apenas no JSON raiz): escolha o MUNDO 3D ideal dentre os 124 mundos do motor (ex: `"cozy_backyard"`, `"sunny_farm"`, `"pine_forest"`, `"tropical_jungle"`, `"sahara_desert"`, `"snowy_alps"`, `"arctic_tundra"`, `"construction_site"`, `"attic_wooden"`, `"elevator_shaft"`, `"xray_clinic"`, `"hospital_er"`, `"chemistry_lab"`, `"physics_accelerator"`, `"robotics_factory"`, `"hydroelectric_dam"`, `"solar_power_plant"`, `"gold_mine_tunnel"`, `"copacabana_beach"`, `"tropical_island"`, `"mars_colony"`, `"moon_surface"`, `"underground_bunker"`, `"busy_avenue"`, `"car_assembly_line"`).
   - `expression` (36 expressões faciais ricas do Feijãozinho!): escolha a mais expressiva para o momento dentre:
     `["determined", "happy", "smile", "laughing", "excited", "proud", "love", "rich", "starstruck", "surprised", "shocked", "mind_blown", "scared", "panicked", "crying", "sad", "angry", "furious", "annoyed", "suspicious", "smug", "wink", "thinking", "confused", "dizzy", "tired", "freezing", "hot", "cool", "nerd", "ew", "sick"]`
   - `action` (19 ações corporais articuladas!): `["dig", "hammer", "carry", "pull_lever", "drive", "talk", "walk", "run", "wave", "point", "think", "shiver", "panic", "salute", "cry", "laugh", "dance", "celebrate", "idle"]`
   - `char_x`: número entre -1.25 e 1.25 (posição do Feijãozinho na superfície, caminhando suavemente)
   - `callout`: opcional `{{"text": "TEXTO CURTO", "subtext": "SUBTEXTO", "color": "#facc15"}}` (use em 6 a 8 blocos-chave: título no bloco 1, contador no 4, caos no 5, R$ 0 no 6, medida real no 7, noite no 8, salto de tempo no 9, grande final no 10! Cores: "#facc15", "#4ade80", "#38bdf8", "#fbbf24").
   - `part`: peça 3D cel-shaded que entra na tela nesse bloco (mais de 115 objetos, carros, blocos de construção e máquinas disponíveis!):
     REGRAS CRÍTICAS DE COERÊNCIA VISUAL (NUNCA QUEBRE!):
     * CADA PEÇA 3D DEVE REPRESENTAR EXATAMENTE O QUE O NARRADOR FALA NAQUELE BLOCO!
     * NUNCA use `water`, `dry_cracked`, `liner`, `water_dirty`, `ducks`, `fish`, `coop` ou `incubator` a menos que o tema seja LITERALMENTE sobre lago, piscina, peixes ou patos!
     * CONSTRUÇÃO / TELHADO / CASA / OBRA: `"brick_wall"`, `"brick_block"`, `"concrete_slab"`, `"steel_beam"`, `"wood_plank"`, `"roof_truss"`, `"roof_tiles_panel"`, `"rain_gutter"`, `"scaffolding"`, `"cement_mixer"`, `"crane"`, `"ladder"`, `"excavator"`, `"bulldozer"`, `"dump_truck"`, `"check_green"`.
     * ELEVADOR / MÁQUINAS / ENGENHARIA / ENERGIA: `"elevator_cab"`, `"counterweight"`, `"hydraulic_piston"`, `"gears"`, `"gear"`, `"engine"`, `"valve_pipe"`, `"pipe"`, `"wind_turbine"`, `"generator"`, `"solar_panel"`, `"battery"`, `"bill_sign"`, `"thermometer"`, `"pump"`, `"cistern"`, `"check_green"`.
     * CIÊNCIA / RAIO-X / HOSPITAL / LABORATÓRIO: `"xray_machine"`, `"hospital_bed"`, `"microscope"`, `"telescope"`, `"flask_lab"`, `"dna_helix"`, `"atom_model"`, `"heart_3d"`, `"computer_desk"`, `"server_rack"`, `"radar_dish"`, `"magnet"`, `"ambulance"`.
     * VEÍCULOS E CARROS 3D: `"sedan_car"`, `"suv_car"`, `"taxi_car"`, `"police_car"`, `"pickup_truck"`, `"water_truck"`, `"fire_truck"`, `"school_bus"`, `"tractor"`, `"forklift"`, `"helicopter"`, `"airplane"`, `"train"`, `"cargo_ship"`, `"ufo"`.
     * GELADEIRA NATURAL / ABRIGO / SOBREVIVÊNCIA / NATUREZA: `"bunker_room"`, `"bunker_hatch"`, `"clay_pot"`, `"food_crates"`, `"sand_layer"`, `"wood_lid"`, `"vent_pipe"`, `"campfire"`, `"camping_tent"`, `"log_cabin"`, `"igloo"`, `"snow_ice"`, `"pine_tree"`, `"cactus"`, `"dog"`, `"cow"`, `"bear"`, `"bee_hive"`, `"fox"`, `"fence_l"`.
     * LAGOS / PISCINAS / FAZENDA DE PATOS / AQUICULTURA: `"water"`, `"dry_cracked"`, `"liner"`, `"water_dirty"`, `"biofilter"`, `"pump"`, `"fish"`, `"ducks"`, `"coop"`, `"corn"`, `"tub"`, `"basket"`, `"ramp"`.

Responda EXCLUSIVAMENTE em JSON válido neste formato (escolha `backdrop` dentre os 147 cenários e `holeShape` entre `"round"`=lago/piscina, `"square"`=geladeira/bunker/porão, `"deep_shaft"`=poço/elevador/mina, `"tunnel"`=abrigo/túnel, `"none"`=construção acima do chão sem buraco):
{{
  "title": "Título interno",
  "backdrop": "construction_site",
  "holeShape": "square",
  "youtube_title": "Título viral curto (<65 chars) com altíssimo CTR",
  "youtube_description": "Descrição curta + hashtags #shorts #comoeFeito #engenharia",
  "youtube_tags": ["como e feito", "engenharia", "diy", "shorts", "curiosidades"],
  "thumbnail_text": "TEXTO CURTO DE 3 PALAVRAS",
  "blocks": [
    {{
      "text": "Fala de 12 a 16 palavras em 2ª pessoa...",
      "expression": "determined",
      "action": "hammer",
      "char_x": -0.8,
      "callout": {{"text": "TÍTULO", "subtext": "PASSO A PASSO", "color": "#facc15"}},
      "part": {{"type": "roof_truss", "color": "#b4783c"}}
    }}
  ]
}}
"""
    raw = call_gemini_json(prompt, temperature=0.82)
    blocks = raw.get("blocks") or []
    if len(blocks) < 6:
        raise RuntimeError(f"Gemini retornou apenas {len(blocks)} blocos para viral_cutaway (mínimo 6).")

    valid_parts = {
        "clay_pot", "food_crates", "sand_layer", "wood_lid", "vent_pipe", "thermometer",
        "brick_wall", "bunker_room", "ladder", "gears", "engine", "campfire", "snow_ice",
        "water", "dry_cracked", "water_dirty", "liner", "biofilter", "pump", "solar_panel",
        "battery", "bill_sign", "fish", "ducks", "coop", "cistern", "incubator", "fox",
        "fence_l", "corn", "tub", "basket", "ramp", "check_green", "pipe", "cylinder", "box", "sphere", "cone",
    } | set(schema.get("supportedProps") or [])
    all_exprs = set(schema["characterOptions"]["expression"]) - {"dead"}
    expr_aliases = {
        "celebrate": "excited",
        "amazed": "starstruck",
        "money": "rich",
        "cold": "freezing",
    }
    valid_actions = set(schema["characterOptions"]["actions"]) - {"collapse"}

    n = len(blocks)
    dialogues_out = []
    tracks_out = []
    stage_parts = []
    t_cursor = 0.25
    prev_x = -0.95

    for idx, blk in enumerate(blocks):
        text = str(blk.get("text", "")).strip()
        if not text:
            continue
        est_dur = max(3.6, round(len(text.split()) / 2.8, 2))
        dlg_id = f"s01_d{idx + 1:02d}_narrator"
        dialogues_out.append({
            "id": dlg_id,
            "characterId": "narrator",
            "startTime": round(t_cursor, 2),
            "duration": est_dur,
            "text": text,
        })

        # Expressão, ação e caminhada suave do Feijãozinho 3D (usando target + fromPos/toPos que o timelineEngine lê!)
        raw_expr = str(blk.get("expression", "happy")).lower().strip()
        raw_expr = expr_aliases.get(raw_expr, raw_expr)
        eng_expr = raw_expr if raw_expr in all_exprs else "happy"
        raw_act = str(blk.get("action", "")).lower()
        if raw_act not in valid_actions:
            raw_act = "dig" if idx == 0 else ("celebrate" if idx == n - 1 else ("wave" if eng_expr == "happy" else "point"))
        cx = max(-1.02, min(1.02, float(blk.get("char_x", -0.95 if idx % 2 == 0 else 0.95))))
        # Evita colidir com biofiltro/tina à esquerda
        pt_preview = str((blk.get("part") or {}).get("type", "")).lower()
        if pt_preview in ("biofilter", "tub", "solar_panel") and cx < 0.2:
            cx = 0.98
        elif pt_preview in ("corn", "battery", "fox") and cx > -0.2:
            cx = -0.98

        tracks_out.append({
            "target": "leo",
            "dialogueId": dlg_id,
            "time": round(t_cursor, 2),
            "duration": est_dur,
            "expression": eng_expr,
            "action": "walk" if abs(cx - prev_x) > 0.45 else raw_act,
            "fromPos": [round(prev_x, 2), 0.0, -0.78],
            "toPos": [round(cx, 2), 0.0, -0.78],
            "rotationY": 0.22 if cx < 0 else -0.22,
        })
        prev_x = cx

        # Callout no topo livre do céu (y: 14%, nunca sobrepõe o chapéu do Feijãozinho!)
        co = blk.get("callout")
        if isinstance(co, dict) and co.get("text"):
            tilt = -3 if idx % 2 == 0 else 3
            tracks_out.append({
                "type": "callout",
                "dialogueId": dlg_id,
                "time": round(t_cursor, 2),
                "duration": min(3.2, est_dur),
                "text": str(co["text"])[:24],
                "subtext": str(co.get("subtext", ""))[:24],
                "color": str(co.get("color", "#facc15")),
                "x": 50,
                "y": 14,
                "tilt": tilt,
            })

        # Peça 3D cel-shaded entrando no corte transversal (com janelas limpas sem empilhar!)
        concept_low = f"{idea.get('concept', '')} {idea.get('hook', '')}".lower()
        is_water_topic = any(k in concept_low for k in ("pato", "lago", "piscina", "peixe", "água", "agua", "açude", "acude", "poço", "poco", "chuva", "cisterna", "hidro", "tanque"))
        water_only_parts = {"water", "water_clean", "dry_cracked", "water_dirty", "liner", "ducks", "fish", "coop", "incubator", "biofilter"}
        pt = blk.get("part")
        if isinstance(pt, dict):
            ptype = str(pt.get("type", "brick_wall")).lower()
            if ptype not in valid_parts:
                ptype = "brick_wall"
            if not is_water_topic and ptype in water_only_parts:
                # Substitui automaticamente por peça seca coerente caso a IA tente vazar lago/pato
                dry_cycle = ["brick_wall", "sand_layer", "clay_pot", "food_crates", "wood_lid", "vent_pipe", "thermometer", "check_green"]
                ptype = dry_cycle[idx % len(dry_cycle)]
            appear_at = round(max(0.01, min(0.92, idx / max(1, n))), 3)
            part_obj = {
                "type": ptype,
                "appearAt": appear_at,
                "color": str(pt.get("color", "#38bdf8")),
            }
            if ptype in ("water_dirty", "bill_sign", "check_green", "fox", "coop", "cistern", "incubator", "thermometer"):
                part_obj["disappearAt"] = round(min(0.98, appear_at + max(0.11, 1.05 / max(1, n))), 3)
            # Anti-poluição: máximo 2 peças sobrepostas dentro do centro do buraco ao mesmo tempo!
            center_pit_parts = {"clay_pot", "food_crates", "sand_layer", "brick_wall", "bunker_room", "snow_ice", "engine", "gears"}
            if ptype in center_pit_parts:
                active_center = [sp for sp in stage_parts if sp.get("type") in center_pit_parts and sp.get("disappearAt", 1.05) > appear_at]
                while len(active_center) >= 2:
                    oldest = active_center.pop(0)
                    oldest["disappearAt"] = appear_at
            stage_parts.append(part_obj)

        t_cursor += est_dur + 0.22

    total_dur = round(max(45.0, t_cursor + 0.8), 2)

    # Coreografia suave de câmera (idêntica ao fazenda_patos_completo.mp4 auditado!)
    cam_kfs = [
        {"time": 0.0, "pos": [0.0, 2.15, 9.2], "lookAt": [0.0, 0.35, 0.2], "fov": 41, "easing": "easeOutCubic"},
        {"time": round(total_dur * 0.16, 2), "pos": [0.0, 1.95, 8.7], "lookAt": [0.0, 0.05, 0.35], "fov": 40, "easing": "easeInOutCubic"},
        {"time": round(total_dur * 0.32, 2), "pos": [-0.08, 2.12, 8.9], "lookAt": [0.0, 0.18, 0.3], "fov": 40, "easing": "easeInOutCubic"},
        {"time": round(total_dur * 0.50, 2), "pos": [0.08, 2.08, 9.0], "lookAt": [0.0, 0.20, 0.3], "fov": 41, "easing": "easeInOutCubic"},
        {"time": round(total_dur * 0.68, 2), "pos": [0.0, 2.02, 8.8], "lookAt": [0.0, 0.25, 0.15], "fov": 41, "easing": "easeInOutCubic"},
        {"time": round(total_dur * 0.85, 2), "pos": [0.0, 2.12, 9.1], "lookAt": [0.0, 0.28, 0.2], "fov": 41, "easing": "easeInOutCubic"},
        {"time": total_dur, "pos": [0.0, 2.05, 8.7], "lookAt": [0.0, 0.32, 0.15], "fov": 40, "easing": "easeOutCubic"},
    ]

    video_json = {
        "meta": {
            "title": raw.get("title") or idea.get("concept", "Como é Feito"),
            "width": width,
            "height": height,
            "fps": 30,
            "backgroundColor": "#67beff",
            "cameraMode": "perspective",
            "shading": "bean3d",
            "subtitleChunkSize": 3,
            "subtitleStyle": "patos_viral",
        },
        "narrator": {
            "name": "Narrador",
            "voiceId": idea.get("elevenlabs_voice_id") or voices["narrator"]["voiceId"],
            "edgeVoice": voices["narrator"]["edgeVoice"],
        },
        "assets": {
            "characters": {
                "leo": {
                    "type": "bean3d",
                    "gender": "male",
                    "outfit": "overalls",
                    "shirtColor": "#dc4a3a",
                    "overallsColor": "#2f62b5",
                    "skinColor": "#fff9f0",
                    "hairStyle": "short",
                    "accessory": "straw_hat",
                    "accessoryColor": "#2f6fb3",
                    "bootColor": "#eab308",
                    "scale": 0.86,
                }
            },
            "textures": {},
            "props": {},
            "audio": {"bgm": {"path": "/assets/audio/bgm_cartoon.mp3", "volume": 0.12}},
        },
        "cast": [
            {
                "id": "leo",
                "name": "Feijãozinho",
                "assetId": "leo",
                "voiceId": voices["protagonist"]["voiceId"],
                "edgeVoice": voices["protagonist"]["edgeVoice"],
                "expression": "determined",
                "position": [-0.95, 0.0, -0.78],
                "rotationY": 0.22,
            }
        ],
        "scenes": [
            {
                "id": "viral_cutaway_main",
                "duration": total_dur,
                "environment": {
                    "theme": "viral_cutaway",
                    "holeShape": (
                        str(raw.get("holeShape")).strip().lower()
                        if str(raw.get("holeShape") or "").strip().lower() in {"round", "square", "deep_shaft", "tunnel", "none"}
                        else (
                            "square" if any(k in f"{idea.get('concept','')} {idea.get('hook','')}".lower() for k in ("geladeira", "bunker", "porão", "porao", "piscina", "cisterna", "cofre", "quarto", "abrigo"))
                            else ("deep_shaft" if any(k in f"{idea.get('concept','')} {idea.get('hook','')}".lower() for k in ("poço", "poco", "elevador", "mina", "furo", "profundo"))
                            else ("tunnel" if any(k in f"{idea.get('concept','')} {idea.get('hook','')}".lower() for k in ("túnel", "tunel", "formigueiro", "toca", "caverna", "metrô"))
                            else ("none" if any(k in f"{idea.get('concept','')} {idea.get('hook','')}".lower() for k in ("telhado", "ponte", "casa na árvore", "casa na arvore", "forno", "fogão"))
                            else "round")))
                        )
                    ),
                    "backdrop": (
                        str(raw.get("backdrop")).strip().lower()
                        if str(raw.get("backdrop", "")).strip().lower() in set(schema.get("supportedThemes") or [])
                        else _pick_topic_worlds(f"{idea.get('concept', '')} {idea.get('hook', '')}".lower())[0]
                    ),
                    "dayNight": True,
                    "nightStart": 0.64,
                    "nightEnd": 0.82,
                    "stageParts": stage_parts,
                    "lights": {"keyIntensity": 1.95, "fillIntensity": 0.7, "rimIntensity": 0.8},
                },
                "props": [],
                "castVisible": ["leo"],
                "camera": cam_kfs,
                "tracks": tracks_out,
                "dialogue": dialogues_out,
            }
        ],
    }

    metadata = {
        "slug": idea["slug"],
        "lang": lang,
        "aspect": aspect,
        "title": raw.get("youtube_title") or video_json["meta"]["title"],
        "alt_titles": [],
        "thumbnail_text": raw.get("thumbnail_text") or "COMO É FEITO",
        "description": raw.get("youtube_description") or f"{video_json['meta']['title']} #shorts #comoeFeito",
        "tags": raw.get("youtube_tags") or ["como e feito", "engenharia", "diy", "shorts"],
        "created_at": datetime.datetime.now().isoformat(),
    }

    proj_dir = PROJECTS_DIR / idea["slug"]
    proj_dir.mkdir(parents=True, exist_ok=True)
    video_path = proj_dir / "video.json"
    meta_path = proj_dir / "metadata.json"
    video_path.write_text(json.dumps(video_json, indent=2, ensure_ascii=False), encoding="utf-8")
    meta_path.write_text(json.dumps(metadata, indent=2, ensure_ascii=False), encoding="utf-8")
    log_line("EPISODE_WRITER", f"[MOTOR v4 CUTAWAY] Salvo {video_path.name} ({len(dialogues_out)} blocos, {len(stage_parts)} peças 3D)!")
    return video_path, meta_path


# ONLY backyard/earth-cutaway DIY channels use the backyard cutaway diorama!
# Space, History, Animals, Mind, Machines use custom per-episode 2.5D/3D procedural scenes so they NEVER show a backyard pond!
CUTAWAY_V4_STYLES = {
    "how_its_made",
    "backyard_diy",
    "shelter_3d",
    "machines_3d",
}


def generate_episode(idea: dict[str, Any], aspect: str = "9:16") -> tuple[Path, Path]:
    schema = load_schema()
    if idea.get("style") in CUTAWAY_V4_STYLES:
        return _generate_viral_cutaway_episode(idea, aspect, schema)
    lang = idea.get("lang", "pt-BR")
    lang_label = "Português do Brasil natural e dinâmico" if lang.startswith("pt") else "punchy American English"
    channel_brand = "E se..." if lang.startswith("pt") else "What if..."
    is_short = aspect == "9:16"
    target_scenes = 4 if is_short else 6

    log_line("EPISODE_WRITER", f"Escrevendo roteiro 2.5D ({aspect}, {lang}) para '{idea['concept']}'...")

    style = idea.get("style", "what_if")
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
    insights_block = ""
    insights_path = DATA_DIR / "analyst_insights.json"
    if insights_path.exists():
        try:
            ins = json.loads(insights_path.read_text(encoding="utf-8"))
            ch_label = style_to_ch_label.get(style, "")
            ch_order = (ins.get("per_channel") or {}).get(ch_label, "")
            insights_block = (
                "\nORDENS OBRIGATÓRIAS DO JUIZ (APLICAR NESTE ROTEIRO):\n"
                f"- Padrões vencedores: {json.dumps(ins.get('winning_patterns', []), ensure_ascii=False)}\n"
                f"- Evitar: {json.dumps(ins.get('avoid_patterns', []), ensure_ascii=False)}\n"
                f"- Foco da rede: {ins.get('next_week_directives', '')}\n"
                + (f"- ORDEM ESPECÍFICA PARA {ch_label}: {ch_order}\n" if ch_order else "")
            )
        except Exception:
            pass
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
            '(ex: label="SEGUNDO 1", label="MINUTO 10", label="HORA 1", label="HORA 24" — ou "DIA 1", "DIA 7", "DIA 15", "DIA 30").\n'
            '2. TODAS as falas em `dialogue` DEVEM usar `characterId: "narrator"` (100% narração em off limpa e envolvente, SEM diálogos infantis entre personagens!).\n'
            '3. A Cena 1 deve abrir EXATAMENTE com a pergunta absurda + o 1º marco de tempo (NUNCA copie ácido — crie cenários 100% originais!).\n'
            '4. Use `"castVisible": ["leo"]` em todas as cenas e defina `"characterExpression"` e `"characterAction"` coerentes com o tema REAL: '
            'se for hábito saudável/positivo (ex: 30 dias sem açúcar, beber água, dormir bem, exercício): Cena 1 `"neutral"` -> Cena 2 `"sick"` ou `"surprised"` (adaptação) -> Cena 3 `"happy"` -> Cena 4 `"happy"` com `"talk"` (PROIBIDO usar `"dead"` ou `"collapse"`!). '
            'SÓ use `"dead"` / `"collapse"` se o tema for literalmente letal (veneno, ácido, lava, sem respirar).\n'
            '5. RAIO-X COERENTE COM O TEMA (NUNCA USE LÍQUIDO VERDE À TOA!): Nas Cenas 2 e 3, inclua `"xray"` combinando 100% com o assunto real:\n'
            '   - Se o vídeo NÃO envolver beber/ingerir líquido (ex: sem dormir, sem açúcar, prender respiração, frio extremo, correr 100km): defina `"showLiquid": false, "liquidColor": null` e foque no órgão real (`"brain"`, `"heart"`, `"lungs"`, `"kidneys"`).\n'
            '   - Se o vídeo envolver beber/ingerir algo, use a COR REAL da bebida: água = `"#38bdf8"` (azul), energético/café/refrigerante = `"#f59e0b"` (âmbar) ou `"#78350f"` (marrom), leite = `"#f8fafc"` (branco), pimenta/lava = `"#ef4444"` (vermelho). PROIBIDO usar verde `"#39ff14"` a menos que seja LITERALMENTE ácido ou veneno!\n'
            '   - Formato de `"xray"`: `{"showLiquid": true|false, "liquidColor": "#38bdf8"|null, "targetOrgan": "stomach"|"brain"|"heart"|"lungs"|"kidneys", "effect": "overdrive"|"dehydrate"|"freeze"|"burn", "label": "RAIO-X: CÉREBRO"}`.'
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
    elif style == "battle":
        style_rules = (
            f'1. Crie exatamente {target_scenes} cenas no formato ÉPICO "QUEM VENCE?" comparando força, velocidade, defesa e física real dos dois lados '
            '(Cena 1: O CONFRONTO -> Cena 2: VANTAGEM LADO A -> Cena 3: VIRADA LADO B -> Cena 4: O VENCEDOR REAL pela ciência).\n'
            '2. Abra nos primeiros 2 segundos com a pergunta direta e termine perguntando quem a pessoa achou que ia ganhar!'
        )
    elif style == "extreme_exp":
        style_rules = (
            f'1. Crie exatamente {target_scenes} cenas simulando um EXPERIMENTO MALUCO DE FÍSICA segundo a segundo '
            '(Cena 1: O TESTE -> Cena 2: PRIMEIRO IMPACTO -> Cena 3: REAÇÃO ABSURDA -> Cena 4: RESULTADO FINAL).\n'
            '2. Use números concretos (temperatura, toneladas, velocidade) e ritmo super ágil (45 a 55s).'
        )
    elif style == "real_mysteries":
        style_rules = (
            f'1. Crie exatamente {target_scenes} cenas contando um MISTÉRIO REAL ou LUGAR PROIBIDO envolvente '
            '(Cena 1: O LUGAR/CASO -> Cena 2: A PISTA BIZARRA -> Cena 3: AS TEORIAS -> Cena 4: O QUE A CIÊNCIA DIZ HOJE).\n'
            '2. Abra nos primeiros 2 segundos criando curiosidade extrema sem palavras sensíveis (evite crime/morte explícita).'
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
5. CONSTRUÇÃO DE CENÁRIO 3D VARIADO (`theme` + `customScene` — OBRIGATÓRIO MUDAR EM CADA CENA!):
   - NUNCA repita o mesmo fundo! Escolha para CADA cena um `"theme"` diferente dentre os **124+ mundos 3D** disponíveis (exemplos: `"busy_avenue"`, `"suburban_neighborhood"`, `"neon_cyber_street"`, `"tokyo_crossing"`, `"luxury_beverly_hills"`, `"construction_site"`, `"airport_runway"`, `"train_station"`, `"harbor_docks"`, `"pine_forest"`, `"tropical_jungle"`, `"sahara_desert"`, `"snowy_alps"`, `"arctic_tundra"`, `"active_volcano"`, `"sunny_farm"`, `"cozy_backyard"`, `"copacabana_beach"`, `"tropical_island"`, `"coral_reef_underwater"`, `"abyssal_trench"`, `"moon_surface"`, `"mars_colony"`, `"space_station_interior"`, `"black_hole_horizon"`, `"ancient_egypt_pyramids"`, `"medieval_castle_courtyard"`, `"bank_vault_room"`, `"prison_cell"`, `"courtroom"`, `"elevator_shaft"`, `"attic_wooden"`, `"xray_clinic"`, `"hospital_er"`, `"operating_room"`, `"chemistry_lab"`, `"dna_biotech_lab"`, `"server_datacenter"`, `"robotics_factory"`, `"brain_mindscape"`, `"tornado_alley"`, `"race_track_pit"`).
   - Além do mundo `"theme"`, monte objetos 3D extras em `"customScene.objects"` posicionados ATRÁS dos personagens (`z` entre `-4.8` e `-1.6`, `x` entre `-3.5` e `3.5`, `y = 0`). Você pode usar **mais de 115 objetos, carros e peças de montagem 3D prontos** em `"shape"`:
     * Carros & Veículos: `"sedan_car"`, `"suv_car"`, `"taxi_car"`, `"police_car"`, `"pickup_truck"`, `"water_truck"`, `"dump_truck"`, `"ambulance"`, `"fire_truck"`, `"school_bus"`, `"supercar"`, `"motorcycle"`, `"tractor"`, `"excavator"`, `"bulldozer"`, `"forklift"`, `"helicopter"`, `"airplane"`, `"train"`, `"cargo_ship"`, `"submarine"`, `"rocket"`, `"ufo"`
     * Construção & Máquinas: `"brick_wall"`, `"steel_beam"`, `"roof_truss"`, `"roof_tiles_panel"`, `"rain_gutter"`, `"scaffolding"`, `"cement_mixer"`, `"crane"`, `"ladder"`, `"gear"`, `"elevator_cab"`, `"counterweight"`, `"hydraulic_piston"`, `"wind_turbine"`, `"generator"`, `"bunker_hatch"`
     * Ciência, Medicina & Natureza: `"xray_machine"`, `"hospital_bed"`, `"microscope"`, `"telescope"`, `"flask_lab"`, `"dna_helix"`, `"atom_model"`, `"heart_3d"`, `"brain"`, `"computer_desk"`, `"server_rack"`, `"radar_dish"`, `"magnet"`, `"pine_tree"`, `"cactus"`, `"campfire"`, `"camping_tent"`, `"log_cabin"`, `"igloo"`, `"iceberg"`, `"tornado"`, `"volcano"`, `"dog"`, `"cow"`, `"shark"`, `"bear"`, `"bee_hive"`
     * Fortuna, Mistério & Casa: `"safe_vault"`, `"gold_bars"`, `"cash_pile"`, `"diamond_giant"`, `"treasure_chest"`, `"crown_3d"`, `"pyramid"`, `"castle"`, `"mansion"`, `"tnt_barrel"`, `"bomb_cartoon"`, `"magic_portal"`, `"cauldron"`, `"prison_bars"`, `"traffic_light"`, `"coffin"`, `"sofa"`, `"fridge"` (ou blocos `"box"`, `"cylinder"`, `"sphere"`, `"cone"`).
   - Escolha também `"cameraStyle"` diferente em cada cena: `"wide_pan"`, `"dolly_zoom"`, `"close_up"`, `"hero_low"`, `"dynamic_arc"`.
6. Use APENAS estes `props`: ["banco_praca", "dinheiro_maleta", "mesa_lab", "reator_azul"]
7. Use as **36 expressões faciais ricas** do Feijãozinho 3D em `expression` / `characterExpression` (varie bastante conforme a emoção!): {json.dumps([e for e in schema['characterOptions']['expression'] if e != 'dead'])} (só use `"dead"` se o tema for literalmente fatal!).
8. Use as **20 ações corporais** em `action` / `characterAction`: {json.dumps([a for a in schema['characterOptions']['actions'] if a != 'collapse'])} (só use `"collapse"` se o tema for literalmente fatal!).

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
