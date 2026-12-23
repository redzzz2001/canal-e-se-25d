#!/usr/bin/env python3
"""
Fábrica Automática de Shorts Estilo Reddit + Fundo Minecraft Parkour (reddit-engine/reddit_factory.py)
1. Gera história viciante em 1ª pessoa (drama familiar, karma instantâneo, vingança) via Gemini Flash
2. Gera áudio + timestamps palavra por palavra (ElevenLabs com fallback automático para Edge-TTS)
3. Desenha o Card branco estilo post do Reddit (Pillow) para os primeiros segundos (enquanto lê o título)
4. Gera legendas .ass grandes, brancas com contorno preto no centro (2-3 palavras por vez)
5. Pega trecho aleatório de backgrounds/*.mp4 (ou baixa trecho No-Copyright via yt-dlp) e renderiza MP4 1080x1920 via FFmpeg
6. Programa automaticamente no YouTube às 10:00 (Brasília) no canal pt-BR-reddit
"""

from __future__ import annotations

import argparse
import asyncio
import datetime
import json
import os
import random
import re
import shutil
import subprocess
import sys
import textwrap
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent
WORKSPACE_DIR = ROOT_DIR.parent
ENGINE_25D_DIR = WORKSPACE_DIR / "video-engine-25d"
BACKGROUNDS_DIR = ROOT_DIR / "backgrounds"
OUTPUT_DIR = ROOT_DIR / "output"
DATA_DIR = ROOT_DIR / "data"

# Reutiliza utilitários de Gemini, logs e upload do pipeline principal
sys.path.insert(0, str(ENGINE_25D_DIR / "pipeline"))
sys.path.insert(0, str(ENGINE_25D_DIR / "scripts"))
from common import call_gemini_json, load_env, log_line, slugify  # type: ignore
from push_video_to_site import register_video_in_dashboard  # type: ignore
from video_validator import validate_short_mp4  # type: ignore

DEFAULT_BG_YT_URL = "https://www.youtube.com/watch?v=u7kdVe8q5zs"  # Orbital - Minecraft Parkour No Copyright


def find_modern_ffmpeg() -> str:
    path_env = os.environ.get("PATH", "")
    exe = "ffmpeg.exe" if os.name == "nt" else "ffmpeg"
    cands = []
    for entry in path_env.split(os.pathsep):
        p = Path(entry.strip().strip('"')) / exe
        if p.is_file():
            cands.append(str(p))
    cands.sort(key=lambda c: (1 if "Python" in c and "Scripts" in c else 0, c))
    for c in cands:
        try:
            r = subprocess.run([c, "-hide_banner", "-filters"], capture_output=True, text=True, timeout=5)
            if "subtitles" in r.stdout or "ass" in r.stdout:
                return c
        except Exception:
            continue
    return shutil.which("ffmpeg") or "ffmpeg"


def probe_duration(path: Path, ffmpeg_bin: str) -> float:
    ffprobe = str(Path(ffmpeg_bin).with_name("ffprobe.exe" if os.name == "nt" else "ffprobe"))
    if not Path(ffprobe).exists():
        ffprobe = shutil.which("ffprobe") or "ffprobe"
    res = subprocess.run(
        [ffprobe, "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", str(path)],
        capture_output=True,
        text=True,
    )
    try:
        return float(res.stdout.strip())
    except Exception:
        return 0.0


def load_reddit_history(mode: str = "reddit") -> dict:
    fname = "terror_history.json" if mode == "terror" else "reddit_history.json"
    p = DATA_DIR / fname
    if not p.exists():
        return {"episodes": []}
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except Exception:
        return {"episodes": []}


def save_reddit_history(hist: dict, mode: str = "reddit") -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    fname = "terror_history.json" if mode == "terror" else "reddit_history.json"
    (DATA_DIR / fname).write_text(json.dumps(hist, indent=2, ensure_ascii=False), encoding="utf-8")


def generate_reddit_story(custom_topic: str | None = None, mode: str = "reddit") -> dict:
    hist = load_reddit_history(mode)
    past_eps = hist.get("episodes", [])
    past_titles = [e.get("title", "") for e in past_eps]

    # Alterna automaticamente entre protagonista mulher e homem (50/50)
    last_gender = past_eps[-1].get("gender") if past_eps else None
    target_gender = "female" if last_gender == "male" else ("male" if last_gender == "female" else random.choice(["female", "male"]))
    gender_instr = (
        "A narradora/protagonista DESTA história DEVE ser uma MULHER (escreva todas as concordâncias no feminino: 'eu estava cansada', 'meu noivo/marido/chefe', etc.)."
        if target_gender == "female"
        else "O narrador/protagonista DESTA história DEVE ser um HOMEM (escreva todas as concordâncias no masculino: 'eu estava cansado', 'minha noiva/esposa/chefe', etc.)."
    )

    if mode == "terror":
        topic_hint = f"Tema obrigatório: {custom_topic}" if custom_topic else (
            "Escolha um relato assustador de TERROR DA MADRUGADA em 1ª pessoa (estilo creepypasta / r/nosleep Brasil): "
            "turno da noite em hospital ou hotel vazio, lista de regras bizarras para sobreviver à noite, "
            "vizinho sinistro às 3 da manhã, câmeras de segurança gravando algo impossível ou estrada deserta."
        )
        channel_desc = 'um canal viral brasileiro de terror chamado "TERROR DA MADRUGADA" no YouTube Shorts'
        word_target = "entre 320 e 390 palavras (para dar ~2 minutos tensos na velocidade 1.25x, com suspense crescente e plot twist arrepiante no final)"
        default_tags = '["terrordamadrugada", "relatosdeterror", "historiasdeterror", "creepypasta", "shorts"]'
    else:
        reddit_themes = [
            "CHEFE / TRABALHO: um chefe arrogante que tentou roubar crédito, cortar férias ou dar calote na comissão e se deu mal na frente da diretoria",
            "VIZINHO FOLGADO: um vizinho rico/arrogante que invadiu vaga, construiu muro no seu terreno ou fazia barulho de madrugada e levou um karma instantâneo",
            "HERANÇA / TESTAMENTO: parentes interesseiros que nunca visitaram o avô/tio e descobriram na leitura do testamento quem realmente ficou com tudo",
            "VIAGEM / AVIÃO: um passageiro folgado exigindo trocar de assento na janela/primeira classe e levando uma resposta seca com a comissária",
            "RESTAURANTE / CONTA: um amigo ou parente que pediu o prato mais caro achando que todos iam rachar a conta igualmente e ficou sem graça na hora de pagar",
            "COLEGA TRAÍRA NO ESCRITÓRIO: colega que apresentou seu projeto como se fosse dele na reunião e travou quando o diretor fez uma pergunta técnica",
            "CONDOMÍNIO / SÍNDICO: síndico aplicando multas inventadas até você mostrar as câmeras e o estatuto na assembleia lotada",
            "TRAIÇÃO / NAMORO: descobrir traição com prova irrefutável (extrato, localização ou áudio) e expor tudo com calma na frente de quem precisava saber",
            "EMPRÉSTIMO / CALOTE: amigo ou primo que pegou dinheiro emprestado dizendo que estava passando necessidade e postou foto viajando no mesmo fim de semana",
            "CLIENTE FOLGADO / LOJA: cliente humilhando funcionário dizendo 'você sabe quem eu sou?' sem saber que estava falando com o dono do lugar",
        ]
        chosen_theme = reddit_themes[len(past_eps) % len(reddit_themes)]
        topic_hint = f"Tema obrigatório: {custom_topic}" if custom_topic else (
            f"TEMA OBRIGATÓRIO DESTE EPISÓDIO (PROIBIDO FALAR DE CUNHADA, CASAMENTO OU BUFFET!): {chosen_theme}. "
            "Escreva como um desabafo REAL de brasileiro no Reddit (r/EuSouOBabaca / r/ProRevenge)."
        )
        channel_desc = 'o maior canal brasileiro de relatos do Reddit ("Rei do Reddit", estilo @CaraDoReddit)'
        word_target = "entre 175 e 215 palavras (para dar ~55s a 72s em 1.5x — ritmo viciante de altíssima retenção para explodir no Shorts!)"
        default_tags = '["historiasdoreddit", "relatos", "eusouobabaca", "karmainstantaneo", "shorts"]'

    judge_block = ""
    try:
        ins_path = ENGINE_25D_DIR / "data" / "analyst_insights.json"
        if ins_path.exists():
            ins = json.loads(ins_path.read_text(encoding="utf-8"))
            ch_order = (ins.get("per_channel") or {}).get("Rei Do Reddit", "")
            judge_block = (
                "\nORDENS OBRIGATÓRIAS DO JUIZ (APLICAR NESTE ROTEIRO):\n"
                f"- Padrões vencedores da rede: {json.dumps(ins.get('winning_patterns', []), ensure_ascii=False)}\n"
                f"- Evitar: {json.dumps(ins.get('avoid_patterns', []), ensure_ascii=False)}\n"
                f"- Diretriz da semana: {ins.get('next_week_directives', '')}\n"
                + (f"- ORDEM ESPECÍFICA PARA REI DO REDDIT: {ch_order}\n" if ch_order else "")
            )
    except Exception:
        pass

    research_block = ""
    try:
        res_path = ENGINE_25D_DIR / "data" / "daily_research.json"
        if res_path.exists():
            res_data = json.loads(res_path.read_text(encoding="utf-8"))
            ch_res = (res_data.get("channels") or {}).get("pt-BR-reddit")
            if isinstance(ch_res, dict) and ch_res.get("concept"):
                research_block = (
                    f"\nTENDÊNCIA QUENTE DO DIA NO BRASIL (Agente Pesquisador · {res_data.get('date', '')}):\n"
                    f"- Assunto em alta: {ch_res.get('trend_used', '')}\n"
                    f"- Ângulo sugerido (mantendo 100% o estilo real do Reddit): {ch_res.get('concept', '')}\n"
                    f"- Gancho sugerido: {ch_res.get('hook', '')}\n"
                )
    except Exception:
        pass

    prompt = f"""
Você é o melhor roteirista de {channel_desc}.
{topic_hint}
{gender_instr}
{judge_block}
{research_block}

Histórias já contadas (NÃO REPETIR):
{json.dumps(past_titles[-30:], ensure_ascii=False)}

REGRAS RIGOROSAS DE QUALIDADE (SEGUIR À RISCA):
1. PROIBIDO CLICHÊS DE IA: NUNCA use frases robóticas como "mal sabia ela", "ela esqueceu de um detalhe", "um detalhe crucial", "foi então que", "para a surpresa de todos" ou "lição aprendida". Escreva como uma pessoa REAL contando uma fofoca/desabafo no WhatsApp ou Reddit Brasil!
2. GANCHO BRUTAL NO `card_title` (8 a 14 palavras): já entregue o conflito mais sujo/absurdo (ex: "Eu estraguei o casamento da minha irmã de propósito e todo mundo me odeia, mas eu faria de novo" ou "Meu pai riu da minha cara no almoço de família até eu mostrar o extrato do banco").
3. ESTRUTURA EM 4 ATOS SEM GORDURA:
   - Ato 1 (2 frases): contexto seco com detalhes concretos (idade, valor em reais, parentesco, lugar específico).
   - Ato 2 (escalada): mostre a injustiça/humilhação acontecendo com **DIÁLOGOS DIRETOS CURTOS** (ex: "Ela virou na frente dos meus tios e soltou: 'Quem não tem dinheiro nem devia sentar nessa mesa.'").
   - Ato 3 (virada/clímax): o momento exato em que o jogo vira na frente de todo mundo (print no grupo da família, contrato, gravação, recibo, advogado, ou resposta seca que cala a sala inteira).
   - Ato 4 (desfecho + pergunta divisiva): o resultado real depois (grupo pegando fogo, pessoa chorando/bloqueada) terminando com uma pergunta que divide opiniões (ex: "Agora minha família diz que eu passei dos limites. Eu fui babaca ou fiz o certo?").
4. Tamanho EXATO do `story_body`: {word_target}.
5. Texto 100% falado limpo: sem asteriscos, sem emojis, sem marcações de ato/cena.

Responda EXCLUSIVAMENTE em JSON válido:
{{
  "card_title": "Título chocante estilo post real do Reddit",
  "story_body": "Texto completo falado da história em primeira pessoa...",
  "youtube_title": "Título curto para o YouTube (<65 chars)",
  "description": "Descrição curta com pergunta divisiva para comentários",
  "tags": {default_tags},
  "gender": "{target_gender}"
}}
"""
    # Loop de aprovação com O CHEFE (Groq) — todos os vídeos automáticos passam pelo Chefe (exceto tema manual do Nicolas!)
    boss_mod = None
    if not custom_topic:
        try:
            import importlib.util
            boss_path = ENGINE_25D_DIR / "pipeline" / "12_boss_approver.py"
            if boss_path.exists():
                spec = importlib.util.spec_from_file_location("boss_approver", boss_path)
                if spec and spec.loader:
                    boss_mod = importlib.util.module_from_spec(spec)
                    spec.loader.exec_module(boss_mod)
        except Exception:
            boss_mod = None

    rejected_notes = []
    best_data = None
    best_score = -1
    data = None

    max_rounds = 4 if boss_mod is not None else 1
    for round_num in range(1, max_rounds + 1):
        boss_fb = ""
        if rejected_notes:
            boss_fb = (
                "\nBRONCA DO CHEFE NAS RODADAS ANTERIORES (CORRIGIR OBRIGATORIAMENTE!):\n"
                + "\n".join(f"- {n}" for n in rejected_notes)
                + "\nEscreva uma história COMPLETAMENTE NOVA, muito mais impactante, real e impossível de pular!\n"
            )
        cand_data = call_gemini_json(prompt + boss_fb, temperature=0.92)
        if boss_mod is None:
            data = cand_data
            break

        verdict = boss_mod.review_ideas_with_boss(
            channel_key="pt-BR-reddit",
            channel_label="Rei Do Reddit",
            style="reddit",
            style_desc=channel_desc,
            candidates=[{
                "concept": cand_data.get("card_title", ""),
                "hook": str(cand_data.get("story_body", ""))[:180],
                "why_viral": cand_data.get("youtube_title", ""),
            }],
            research_block=research_block,
            insights_block=judge_block,
            past_titles=past_titles,
            round_num=round_num,
            max_rounds=max_rounds,
            min_score=80,
        )
        if verdict["score"] > best_score:
            best_score = verdict["score"]
            best_data = cand_data
        if verdict["approved"]:
            data = cand_data
            break
        rejected_notes.append(
            f"Rodada {round_num} RECUSADA ({verdict['score']}/100): '{cand_data.get('card_title', '')}' — "
            f"Motivo: {verdict['reason']} | Correção: {verdict['feedback_for_gemini']}"
        )

    if data is None:
        data = best_data or {}

    data["gender"] = target_gender
    prefix = "terror_" if mode == "terror" else "reddit_"
    data["slug"] = prefix + slugify(data.get("card_title", "relato"), max_len=38)
    return data


FEMALE_VOICES = [
    ("pt-BR-FranciscaNeural", "+0Hz"),
    ("pt-BR-FranciscaNeural", "+5Hz"),
    ("pt-BR-FranciscaNeural", "-4Hz"),
    ("en-US-AvaMultilingualNeural", "+0Hz"),
    ("en-US-EmmaMultilingualNeural", "+0Hz"),
]

MALE_VOICES = [
    ("pt-BR-AntonioNeural", "+0Hz"),
    ("pt-BR-AntonioNeural", "+5Hz"),
    ("pt-BR-AntonioNeural", "-5Hz"),
    ("en-US-AndrewMultilingualNeural", "+0Hz"),
    ("en-US-BrianMultilingualNeural", "+0Hz"),
]


async def _synth_edge(text: str, voice: str, pitch: str, out_mp3: Path, rate: str = "+50%") -> tuple[list[dict], float]:
    import edge_tts

    comm = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch, boundary="WordBoundary")
    words: list[dict] = []
    with out_mp3.open("wb") as f:
        async for chunk in comm.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                st = round(chunk["offset"] / 10_000_000, 4)
                dur = round(chunk["duration"] / 10_000_000, 4)
                words.append({"word": chunk["text"], "start": st, "end": round(st + dur, 4)})
    return words, (words[-1]["end"] if words else 0.0)


def generate_voice_with_words(title_text: str, body_text: str, gender: str, work_dir: Path, ffmpeg_bin: str, mode: str = "reddit") -> tuple[Path, list[dict], float, float]:
    """Gera áudio do título + áudio da história (Edge-TTS neural variado por gênero) e concatena com precisão."""
    try:
        import edge_tts  # noqa: F401
    except ImportError:
        subprocess.check_call([sys.executable, "-m", "pip", "install", "-q", "edge-tts"])

    voice, pitch = random.choice(FEMALE_VOICES if gender == "female" else MALE_VOICES)
    rate = "+25%" if mode == "terror" else "+50%"
    if mode == "terror":
        pitch = "-6Hz" if gender == "male" else "-4Hz"

    title_mp3 = work_dir / "title.mp3"
    body_mp3 = work_dir / "body.mp3"
    full_mp3 = work_dir / "voice_full.mp3"

    log_line("REDDIT_FACTORY", f"Sintetizando narração ({mode} | {gender} -> {voice}, pitch={pitch}, rate={rate})...")
    t_words, t_dur_est = asyncio.run(_synth_edge(title_text, voice, pitch, title_mp3, rate=rate))
    b_words, _ = asyncio.run(_synth_edge(body_text, voice, pitch, body_mp3, rate=rate))

    title_dur = probe_duration(title_mp3, ffmpeg_bin) or t_dur_est or 3.5
    body_dur = probe_duration(body_mp3, ffmpeg_bin) or 50.0
    pause = 0.25

    # Concatena título + pausa curta + história
    subprocess.run(
        [
            ffmpeg_bin, "-y",
            "-i", str(title_mp3),
            "-i", str(body_mp3),
            "-filter_complex", f"[0:a]apad=pad_dur={pause:.2f}[a0];[a0][1:a]concat=n=2:v=0:a=1[out]",
            "-map", "[out]", "-c:a", "libmp3lame", "-b:a", "192k", str(full_mp3),
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        check=True,
    )

    offset = title_dur + pause
    shifted_body_words = [
        {"word": w["word"], "start": round(w["start"] + offset, 4), "end": round(w["end"] + offset, 4)}
        for w in b_words
    ]
    total_dur = probe_duration(full_mp3, ffmpeg_bin) or (offset + body_dur)
    return full_mp3, shifted_body_words, title_dur + 0.15, total_dur


def draw_reddit_card(title_text: str, out_png: Path, channel_name: str = "Rei do Reddit") -> None:
    """Usa o template oficial do Rei do Reddit (card_template_rei_do_reddit.png) e escreve o título centralizado."""
    from PIL import Image, ImageDraw, ImageFont

    tpl_path = ROOT_DIR / "assets" / "card_template_rei_do_reddit.png"
    font_candidates = [
        "C:/Windows/Fonts/segoeuib.ttf",
        "C:/Windows/Fonts/arialbd.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ]
    font_file = next((c for c in font_candidates if Path(c).exists()), None)

    if tpl_path.exists():
        img = Image.open(tpl_path).convert("RGBA")
        # Redimensiona mantendo proporção para largura ideal no vídeo 1080x1920
        target_w = 960
        target_h = int(round(img.height * (target_w / img.width)))
        img = img.resize((target_w, target_h), Image.Resampling.LANCZOS)
        draw = ImageDraw.Draw(img)

        # Área branca segura entre o cabeçalho (avatar/nome) e o rodapé (99+ / Share)
        x_pad = int(target_w * 0.065)
        max_text_w = target_w - 2 * x_pad
        y_top = int(target_h * 0.36)
        y_bottom = int(target_h * 0.79)
        box_h = y_bottom - y_top

        chosen_font = ImageFont.load_default()
        chosen_lines = [title_text.strip()]
        chosen_line_h = 44

        for fsize in (48, 44, 40, 36, 32):
            font = ImageFont.truetype(font_file, fsize) if font_file else ImageFont.load_default()
            # Quebra de linha respeitando a largura real em pixels
            words = title_text.strip().split()
            lines = []
            cur = ""
            for w in words:
                test = f"{cur} {w}".strip()
                if draw.textbbox((0, 0), test, font=font)[2] <= max_text_w:
                    cur = test
                else:
                    if cur:
                        lines.append(cur)
                    cur = w
            if cur:
                lines.append(cur)
            line_h = int(fsize * 1.24)
            if len(lines) * line_h <= box_h or fsize == 32:
                chosen_font = font
                chosen_lines = lines
                chosen_line_h = line_h
                break

        total_h = len(chosen_lines) * chosen_line_h
        ty = y_top + max(0, (box_h - total_h) // 2)
        for line in chosen_lines:
            draw.text((x_pad, ty), line, font=chosen_font, fill=(12, 12, 16, 255))
            ty += chosen_line_h

        img.save(out_png, "PNG")
        return

    # Fallback procedural caso o template não exista
    card_w, card_h = 940, 460
    img = Image.new("RGBA", (card_w, card_h), (255, 255, 255, 255))
    draw = ImageDraw.Draw(img)
    font = ImageFont.truetype(font_file, 44) if font_file else ImageFont.load_default()
    draw.text((48, 160), "\n".join(textwrap.wrap(title_text, 28)), font=font, fill=(10, 10, 15, 255))
    img.save(out_png, "PNG")


def _fmt_ass_time(sec: float) -> str:
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = sec % 60
    return f"{h}:{m:02d}:{s:05.2f}"


def write_viral_ass(words: list[dict], out_ass: Path, words_per_chunk: int = 2) -> None:
    """Cria legendas .ass grandes brancas com contorno preto forte no centro da tela."""
    header = """[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Viral,Lilita One,96,&H00FFFFFF,&H0000FFFF,&H00000000,&H00000000,-1,0,0,0,100,100,1,0,1,10,6,5,60,60,60,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    events = []
    i = 0
    while i < len(words):
        chunk = words[i : i + words_per_chunk]
        start = chunk[0]["start"]
        end = chunk[-1]["end"]
        if i + words_per_chunk < len(words):
            next_start = words[i + words_per_chunk]["start"]
            end = min(max(end, start + 0.15), next_start)
        txt = " ".join(w["word"] for w in chunk).replace("{", "").replace("}", "")
        events.append(f"Dialogue: 0,{_fmt_ass_time(start)},{_fmt_ass_time(end)},Viral,,0,0,0,,{txt}")
        i += words_per_chunk

    out_ass.write_text(header + "\n".join(events) + "\n", encoding="utf-8")


def get_background_clip(duration: float, work_dir: Path, ffmpeg_bin: str) -> Path:
    """Usa MP4 local em backgrounds/ ou baixa trecho aleatório do Minecraft Parkour No-Copyright."""
    BACKGROUNDS_DIR.mkdir(parents=True, exist_ok=True)
    local_videos = sorted(
        p for p in BACKGROUNDS_DIR.iterdir()
        if p.is_file() and p.suffix.lower() in {".mp4", ".webm", ".mkv", ".mov"}
    )
    clip_out = work_dir / "bg_clip.mp4"

    if local_videos:
        src = random.choice(local_videos)
        src_dur = probe_duration(src, ffmpeg_bin)
        max_start = max(0.0, src_dur - duration - 2.0)
        start_sec = random.uniform(0, max_start) if max_start > 5 else 0.0
        log_line("REDDIT_FACTORY", f"Cortando fundo local {src.name} a partir de {start_sec:.1f}s...")
        subprocess.run(
            [
                ffmpeg_bin, "-y", "-ss", f"{start_sec:.2f}", "-i", str(src),
                "-t", f"{duration + 1.0:.2f}",
                "-vf", "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30",
                "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", str(clip_out),
            ],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            check=True,
        )
        return clip_out

    # Tenta baixar trecho aleatório de 90s do Minecraft Parkour No Copyright via yt-dlp
    try:
        try:
            import yt_dlp  # noqa: F401
        except ImportError:
            subprocess.check_call([sys.executable, "-m", "pip", "install", "-q", "yt-dlp"])

        urls_file = ROOT_DIR / "backgrounds_urls.json"
        bg_urls = [DEFAULT_BG_YT_URL]
        if urls_file.exists():
            try:
                loaded = json.loads(urls_file.read_text(encoding="utf-8")).get("urls") or []
                if loaded:
                    bg_urls = loaded
            except Exception:
                pass
        chosen_url = random.choice(bg_urls)

        start_s = random.randint(20, 480)
        end_s = start_s + int(duration) + 6
        raw_dl = work_dir / "mc_raw.mp4"
        log_line("REDDIT_FACTORY", f"Baixando trecho de fundo No-Copyright ({start_s}s-{end_s}s) de {chosen_url}...")
        res = subprocess.run(
            [
                sys.executable, "-m", "yt_dlp",
                "-f", "bv*[height<=1080][ext=mp4]/bv*[height<=1080]",
                "--download-sections", f"*{start_s}-{end_s}",
                "--force-keyframes-at-cuts",
                "--ffmpeg-location", str(Path(ffmpeg_bin).parent),
                "-o", str(raw_dl),
                chosen_url,
            ],
            capture_output=True,
            text=True,
            timeout=180,
        )
        if res.returncode == 0 and raw_dl.exists() and raw_dl.stat().st_size > 100_000:
            subprocess.run(
                [
                    ffmpeg_bin, "-y", "-i", str(raw_dl),
                    "-t", f"{duration + 1.0:.2f}",
                    "-vf", "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30",
                    "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", str(clip_out),
                ],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                check=True,
            )
            return clip_out
    except Exception as e:
        log_line("REDDIT_FACTORY", f"Fallback de fundo procedural (yt-dlp indisponível: {e})", "WARN")

    raise RuntimeError(
        "Nenhum vídeo de fundo real encontrado em reddit-engine/backgrounds/ e yt-dlp falhou. "
        "Abortando para NUNCA subir vídeo com fundo roxo/vazio!"
    )


def draw_terror_card(title_text: str, out_png: Path) -> None:
    """Desenha um card dark sombrio (preto + borda vermelho sangue) para TERROR DA MADRUGADA."""
    from PIL import Image, ImageDraw, ImageFont

    font_candidates = [
        "C:/Windows/Fonts/segoeuib.ttf",
        "C:/Windows/Fonts/arialbd.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ]
    font_file = next((c for c in font_candidates if Path(c).exists()), None)
    card_w, card_h = 960, 500
    img = Image.new("RGBA", (card_w, card_h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    draw.rounded_rectangle([(6, 6), (card_w - 6, card_h - 6)], radius=32, fill=(14, 14, 20, 240), outline=(220, 38, 38, 255), width=5)

    av_size = 92
    av_path = ENGINE_25D_DIR / "assets" / "branding" / "avatar_terror_da_madrugada.png"
    if av_path.exists():
        av = Image.open(av_path).convert("RGBA").resize((av_size, av_size), Image.Resampling.LANCZOS)
        mask = Image.new("L", (av_size, av_size), 0)
        ImageDraw.Draw(mask).ellipse([(0, 0), (av_size, av_size)], fill=255)
        img.paste(av, (42, 36), mask)

    font_hdr = ImageFont.truetype(font_file, 36) if font_file else ImageFont.load_default()
    font_sub = ImageFont.truetype(font_file, 24) if font_file else ImageFont.load_default()
    font_title = ImageFont.truetype(font_file, 44) if font_file else ImageFont.load_default()

    draw.text((156, 46), "TERROR DA MADRUGADA", font=font_hdr, fill=(248, 113, 113, 255))
    draw.text((156, 92), "03:00 AM  •  RELATO REAL", font=font_sub, fill=(148, 163, 184, 255))

    wrapped = textwrap.wrap(title_text.strip(), width=28)[:4]
    ty = 175
    for line in wrapped:
        draw.text((46, ty), line, font=font_title, fill=(248, 250, 252, 255))
        ty += 56

    draw.text((46, card_h - 66), "666+   |   99+ comentarios   |   Compartilhar", font=font_sub, fill=(148, 163, 184, 255))
    img.save(out_png, "PNG")


def render_reddit_short(
    bg_clip: Path,
    card_png: Path,
    ass_path: Path,
    voice_mp3: Path,
    card_duration: float,
    total_duration: float,
    out_mp4: Path,
    ffmpeg_bin: str,
    mode: str = "reddit",
) -> None:
    # Escapa caminhos para filtro ass do FFmpeg no Windows/Linux e aponta fontsdir para Lilita One
    ass_escaped = str(ass_path).replace("\\", "/").replace(":", "\\:")
    fonts_dir = str(ROOT_DIR / "assets" / "fonts").replace("\\", "/").replace(":", "\\:")
    bg_grade = "eq=brightness=-0.16:contrast=1.18:saturation=0.55,vignette=PI/3" if mode == "terror" else "null"
    filter_complex = (
        f"[0:v]{bg_grade}[bg];"
        f"[bg][1:v]overlay=(W-w)/2:(H-h)/2:enable='between(t,0,{card_duration:.2f})'[v1];"
        f"[v1]ass='{ass_escaped}':fontsdir='{fonts_dir}'[vout]"
    )
    cmd = [
        ffmpeg_bin, "-y",
        "-stream_loop", "-1", "-i", str(bg_clip),
        "-i", str(card_png),
        "-i", str(voice_mp3),
        "-filter_complex", filter_complex,
        "-map", "[vout]", "-map", "2:a",
        "-t", f"{total_duration + 0.35:.2f}",
        "-c:v", "libx264", "-preset", "fast", "-crf", "19", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart",
        str(out_mp4),
    ]
    log_line("REDDIT_FACTORY", f"Renderizando Short final ({total_duration:.1f}s)...")
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"FFmpeg falhou:\n{res.stderr[-600:]}")


def compute_next_publish_utc(history: dict, hour: int = 16, minute: int = 30) -> str:
    tz = datetime.timezone(datetime.timedelta(hours=-3))
    now = datetime.datetime.now(tz)
    cand = now.replace(hour=hour, minute=minute, second=0, microsecond=0)
    cand += datetime.timedelta(minutes=random.randint(-8, 14))
    if cand <= now + datetime.timedelta(minutes=20):
        cand += datetime.timedelta(days=1)
    booked = set()
    for ep in history.get("episodes", []):
        if ep.get("scheduled_publish_at"):
            try:
                dt = datetime.datetime.fromisoformat(ep["scheduled_publish_at"].replace("Z", "+00:00"))
                dt_loc = dt.astimezone(tz)
                booked.add((dt_loc.date(), "AM" if dt_loc.hour < 15 else "PM"))
            except Exception:
                pass
    bucket = "AM" if cand.hour < 15 else "PM"
    while (cand.date(), bucket) in booked:
        cand += datetime.timedelta(days=1)
    return cand.astimezone(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def main() -> int:
    parser = argparse.ArgumentParser(description="Fábrica de Shorts Estilo Reddit / Terror + Gameplay")
    parser.add_argument("--mode", default="reddit", choices=["reddit", "terror"])
    parser.add_argument("--topic", default=None)
    parser.add_argument("--skip-upload", action="store_true")
    args = parser.parse_args()

    load_env()
    ffmpeg_bin = find_modern_ffmpeg()
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    channel_key = "pt-BR-terror" if args.mode == "terror" else "pt-BR-reddit"

    # Pre-flight auth ANTES de renderizar
    mod5 = None
    if not args.skip_upload:
        import importlib.util
        spec = importlib.util.spec_from_file_location("yt_upload", ENGINE_25D_DIR / "pipeline" / "05_youtube_upload.py")
        mod5 = importlib.util.module_from_spec(spec)
        assert spec and spec.loader
        spec.loader.exec_module(mod5)
        auth_ok, auth_msg = mod5.preflight_check_auth(channel_key)
        if not auth_ok:
            log_line("REDDIT_FACTORY", f"Abortando antes do render: {auth_msg}", "ERROR")
            return 1

    story = generate_reddit_story(custom_topic=args.topic, mode=args.mode)
    slug = story["slug"]
    work_dir = OUTPUT_DIR / f"_tmp_{slug}"
    work_dir.mkdir(parents=True, exist_ok=True)

    log_line("REDDIT_FACTORY", f"[{args.mode}] História gerada: '{story['card_title']}'")
    voice_mp3, words, card_dur, total_dur = generate_voice_with_words(
        story["card_title"], story["story_body"], story.get("gender", "male"), work_dir, ffmpeg_bin, mode=args.mode
    )
    card_png = work_dir / "card.png"
    ass_path = work_dir / "subs.ass"
    if args.mode == "terror":
        draw_terror_card(story["card_title"], card_png)
    else:
        draw_reddit_card(story["card_title"], card_png)
    write_viral_ass(words, ass_path, words_per_chunk=2)
    bg_clip = get_background_clip(total_dur, work_dir, ffmpeg_bin)

    out_mp4 = OUTPUT_DIR / f"{slug}.mp4"
    render_reddit_short(bg_clip, card_png, ass_path, voice_mp3, card_dur, total_dur, out_mp4, ffmpeg_bin, mode=args.mode)
    log_line("REDDIT_FACTORY", f"MP4 pronto: {out_mp4}")

    # Gatekeeper ffprobe: garante 9:16, áudio válido e duração <= 120s antes do upload
    ok_vid, vid_msg = validate_short_mp4(out_mp4, max_duration_sec=120.0, require_vertical=True)
    if not ok_vid:
        log_line("REDDIT_FACTORY", f"GATEKEEPER BLOQUEOU UPLOAD: {vid_msg}", "ERROR")
        shutil.rmtree(work_dir, ignore_errors=True)
        return 1
    log_line("REDDIT_FACTORY", f"Validação ffprobe: {vid_msg}")

    pack_path = OUTPUT_DIR / f"{slug}_publish_pack.json"
    hashtags = ["#shorts", "#terrordamadrugada", "#terror"] if args.mode == "terror" else ["#shorts", "#historiasdoreddit", "#relatos"]
    pack = {
        "project": slug,
        "video_file": str(out_mp4),
        "thumbnail_file": None,
        "title": story.get("youtube_title") or story["card_title"][:95],
        "description": story.get("description") or "O que você faria nessa situação? Comente!",
        "tags": story.get("tags") or ["historiasdoreddit", "shorts", "relatos"],
        "hashtags": hashtags,
        "status": "ready_to_upload",
    }
    pack_path.write_text(json.dumps(pack, indent=2, ensure_ascii=False), encoding="utf-8")

    hist = load_reddit_history(args.mode)
    tz_br = datetime.timezone(datetime.timedelta(hours=-3))
    is_slot2 = datetime.datetime.now(tz_br).hour >= 11
    if args.mode == "terror":
        pub_hour, pub_min = (22, 30)
    else:
        pub_hour, pub_min = (17, 15) if is_slot2 else (12, 15)
    channel_key = "pt-BR-terror" if args.mode == "terror" else "pt-BR-reddit"
    publish_at = compute_next_publish_utc(hist, hour=pub_hour, minute=pub_min)
    yt_url = None

    if not args.skip_upload:
        import importlib.util
        spec = importlib.util.spec_from_file_location("yt_upload", ENGINE_25D_DIR / "pipeline" / "05_youtube_upload.py")
        mod5 = importlib.util.module_from_spec(spec)
        assert spec and spec.loader
        spec.loader.exec_module(mod5)
        vid = mod5.upload_from_pack(pack_path, channel=channel_key, privacy="private", publish_at=publish_at, interactive=False)
        if vid:
            yt_url = f"https://youtu.be/{vid}"
            register_video_in_dashboard(
                channel_key=channel_key,
                video_id=vid,
                title=pack["title"],
                duration_sec=int(round(total_dur)),
                publish_at=publish_at,
                privacy="private",
            )

    hist["episodes"].append(
        {
            "slug": slug,
            "title": story["card_title"],
            "gender": story.get("gender", "male"),
            "mode": args.mode,
            "created_at": datetime.datetime.now().isoformat(timespec="seconds"),
            "scheduled_publish_at": publish_at if yt_url else None,
            "youtube_url": yt_url,
            "status": "scheduled" if yt_url else "rendered",
        }
    )
    save_reddit_history(hist, args.mode)
    shutil.rmtree(work_dir, ignore_errors=True)
    log_line("REDDIT_FACTORY", f"CONCLUÍDO [{args.mode}]! MP4={out_mp4.name} | YT={yt_url or 'salvo_local'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
