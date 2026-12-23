#!/usr/bin/env python3
"""
Orquestrador Dual-Channel 100% Automático (pipeline/run_dual_channel.py)
Roda todos os dias para TODOS os canais habilitados em config/channels.json
(pt-BR e en-US):
  1. Minera tendência nativa do idioma
  2. Gera roteiro + video.json + metadata CTR
  3. Gera áudio (ElevenLabs com fallback automático para Edge-TTS) + Auto-Sync
  4. Renderiza MP4 + Thumbnail
  5. Faz upload automático no canal correspondente do YouTube (se conectado)
"""

from __future__ import annotations

import argparse
import datetime
import importlib.util
import json
import random
import shutil
import sys
import traceback
from pathlib import Path

PIPE_DIR = Path(__file__).resolve().parent
ROOT_DIR = PIPE_DIR.parent
sys.path.insert(0, str(PIPE_DIR))
from common import load_history, log_line, save_history, slugify
from push_video_to_site import register_video_in_dashboard
from video_validator import validate_short_mp4
import importlib.util as _ilu


def compute_next_publish_at(channel_key: str, cfg: dict, slot: int | None = None) -> str | None:
    """Calcula o próximo slot livre (2 vídeos/dia: Turno 1 Almoço + Turno 2 Tarde) com jitter anti-spam."""
    if not cfg.get("schedule_enabled", False):
        return None

    tz_offset = int(cfg.get("timezone_offset_hours", -3))
    tz = datetime.timezone(datetime.timedelta(hours=tz_offset))
    now_local = datetime.datetime.now(tz)

    # Auto-detecta turno pelo horário de execução (manhã < 11h = Turno 1; 11h+ = Turno 2)
    eff_slot = slot if slot in (1, 2) else (1 if now_local.hour < 11 else 2)
    base_h = int(cfg.get("schedule_hour_local", 12))
    base_m = int(cfg.get("schedule_minute_local", 0))
    if eff_slot == 1:
        hour = int(cfg.get("slot1_hour", min(13, base_h)))
        minute = int(cfg.get("slot1_minute", base_m))
    else:
        hour = int(cfg.get("slot2_hour", min(18, max(16, base_h + 5))))
        minute = int(cfg.get("slot2_minute", base_m))

    candidate = now_local.replace(hour=hour, minute=minute, second=0, microsecond=0)
    # Jitter aleatório entre -6 e +10 minutos para evitar padrão robótico em hora exata :00
    jitter_min = random.randint(-6, 10)
    candidate += datetime.timedelta(minutes=jitter_min)

    if candidate <= now_local + datetime.timedelta(minutes=20):
        candidate += datetime.timedelta(days=1)

    # Evita colidir com o MESMO turno (AM < 15h vs PM >= 15h) no histórico PARA ESTE MESMO CANAL
    history = load_history()
    booked_slots = set()
    ch_prefix = f"{channel_key.lower().replace('-', '_')}_"
    for ep in history.get("episodes", []):
        ep_ch = ep.get("channel")
        same_channel = (ep_ch == channel_key) or (ep_ch is None and str(ep.get("slug", "")).startswith(ch_prefix))
        if same_channel and ep.get("scheduled_publish_at"):
            try:
                dt_utc = datetime.datetime.fromisoformat(ep["scheduled_publish_at"].replace("Z", "+00:00"))
                dt_loc = dt_utc.astimezone(tz)
                booked_slots.add((dt_loc.date(), "AM" if dt_loc.hour < 15 else "PM"))
            except Exception:
                pass

    bucket = "AM" if candidate.hour < 15 else "PM"
    while (candidate.date(), bucket) in booked_slots:
        candidate += datetime.timedelta(days=1)

    utc_str = candidate.astimezone(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    log_line(
        "DUAL_FACTORY",
        f"[{channel_key}] Agendamento Turno {eff_slot} calculado: {candidate.strftime('%d/%m/%Y %H:%M')} (UTC: {utc_str})",
    )
    return utc_str


def _load_mod(name: str, filename: str):
    spec = importlib.util.spec_from_file_location(name, PIPE_DIR / filename)
    mod = importlib.util.module_from_spec(spec)
    assert spec and spec.loader
    spec.loader.exec_module(mod)
    return mod


def run_channel(
    channel_key: str,
    cfg: dict,
    skip_render: bool = False,
    skip_upload: bool = False,
    custom_topic: str | None = None,
    publish_now: bool = False,
) -> bool:
    lang = cfg.get("lang", channel_key)
    style = cfg.get("style", "what_if")
    aspect = cfg.get("aspect", "9:16")
    tts_primary = cfg.get("tts_primary", "elevenlabs")
    tts_fallback = cfg.get("tts_fallback", "edge")
    crf = int(cfg.get("crf", 18))
    preset = cfg.get("preset", "fast")
    upload_enabled = bool(cfg.get("upload_enabled", True)) and not skip_upload
    ig_enabled = bool(cfg.get("instagram_enabled", False)) and not skip_upload
    course_cta = cfg.get("course_cta", "")
    privacy = "public" if publish_now else cfg.get("upload_privacy", "public")

    log_line("DUAL_FACTORY", f"--- INICIANDO CANAL [{channel_key}] ({lang} | style={style} | {aspect}) ---")
    try:
        mod1 = _load_mod("trend_scout", "01_trend_scout.py")
        mod2 = _load_mod("episode_writer", "02_episode_writer.py")
        mod3 = _load_mod("audio_sync", "03_audio_and_sync.py")
        mod4 = _load_mod("render_pack", "04_render_and_pack.py")
        mod5 = _load_mod("yt_upload", "05_youtube_upload.py")
        mod8 = _load_mod("ig_upload", "08_instagram_upload.py")

        # 1. Pre-flight check de autenticação ANTES de gastar tempo renderizando
        if upload_enabled and not skip_render:
            auth_ok, auth_msg = mod5.preflight_check_auth(channel_key)
            if not auth_ok:
                log_line("DUAL_FACTORY", f"[{channel_key}] Abortando antes do render: {auth_msg}", "ERROR")
                return False

        if custom_topic:
            idea = {
                "slug": slugify(custom_topic),
                "lang": lang,
                "style": style,
                "concept": custom_topic,
                "hook": custom_topic,
                "escalation_arc": [],
            }
            log_line("DUAL_FACTORY", f"[{channel_key}] Usando tema customizado: '{custom_topic}'")
        else:
            idea = mod1.select_idea(lang=lang, style=style)
        slug = f"{channel_key.lower().replace('-', '_')}_{idea['slug']}"
        idea["slug"] = slug
        if cfg.get("elevenlabs_voice_id"):
            idea["elevenlabs_voice_id"] = cfg["elevenlabs_voice_id"]

        mod2.generate_episode(idea, aspect=aspect)
        # Agente Diretor de Dublagem EXCLUSIVO do canal "E se..." (escolhe vozes ElevenLabs por aparência, gênero e idade!)
        if channel_key == "pt-BR" and tts_primary == "elevenlabs":
            try:
                mod_cast = _load_mod("voice_casting", "14_voice_casting_agent.py")
                mod_cast.cast_voices_for_ese(slug)
            except Exception as cast_err:
                log_line("DUAL_FACTORY", f"[pt-BR] Aviso Agente de Dublagem: {cast_err}", "WARN")
        tts_used = mod3.generate_audio_with_fallback(slug, primary=tts_primary, fallback=tts_fallback)
        total_dur = mod3.sync_timings(slug)
        pack_path = mod4.render_and_pack(slug, crf=crf, preset=preset, skip_render=skip_render)

        # 2. Gatekeeper ffprobe: bloqueia upload se MP4 estiver corrompido, mudo, fora de 9:16 ou > 120s
        if not skip_render and pack_path.exists():
            pack_data = json.loads(pack_path.read_text(encoding="utf-8"))
            mp4_file = Path(pack_data["video_file"])
            ok_vid, vid_msg = validate_short_mp4(mp4_file, max_duration_sec=120.0, require_vertical=(aspect == "9:16"))
            if not ok_vid:
                log_line("DUAL_FACTORY", f"[{channel_key}] GATEKEEPER BLOQUEOU UPLOAD: {vid_msg}", "ERROR")
                return False
            log_line("DUAL_FACTORY", f"[{channel_key}] Validação ffprobe: {vid_msg}")

            # 2b. Inspetor Visual IA (Visão Gratuita Gemini / Groq): vê 6 frames reais do MP4 antes de postar!
            try:
                vis_mod = _load_mod("visual_inspector", "13_visual_inspector.py")
                vis_ok, vis_msg = vis_mod.inspect_video_visuals(
                    mp4_file,
                    channel_key=channel_key,
                    title=pack_data.get("title", idea.get("concept", slug)),
                    script_summary=f"{idea.get('concept', '')} | {idea.get('hook', '')}",
                )
                if not vis_ok:
                    log_line("DUAL_FACTORY", f"[{channel_key}] INSPETOR VISUAL BLOQUEOU UPLOAD: {vis_msg}", "ERROR")
                    return False
                log_line("DUAL_FACTORY", f"[{channel_key}] Inspetor Visual APROVOU: {vis_msg}")
            except Exception as vis_err:
                log_line("DUAL_FACTORY", f"[{channel_key}] Aviso Inspetor Visual: {vis_err}", "WARN")

            # Injeta CTA do curso na descrição do pacote antes do upload
            if course_cta and course_cta not in pack_data.get("description", ""):
                pack_data["description"] = f"{pack_data.get('description', '').strip()}\n\n{course_cta}".strip()
                pack_path.write_text(json.dumps(pack_data, indent=2, ensure_ascii=False), encoding="utf-8")

        video_url = None
        publish_at = None if publish_now else (compute_next_publish_at(channel_key, cfg) if upload_enabled else None)
        if upload_enabled and not skip_render:
            vid = mod5.upload_from_pack(
                pack_path,
                channel=channel_key,
                privacy=privacy,
                publish_at=publish_at,
                interactive=False,
            )
            if vid:
                video_url = f"https://youtu.be/{vid}"
                pack_info = json.loads(pack_path.read_text(encoding="utf-8"))
                register_video_in_dashboard(
                    channel_key=channel_key,
                    video_id=vid,
                    title=pack_info.get("title", slug),
                    duration_sec=int(round(total_dur)),
                    publish_at=publish_at,
                    privacy="private" if publish_at else privacy,
                )
                if publish_at:
                    history = load_history()
                    for ep in history.get("episodes", []):
                        if ep.get("slug") == slug:
                            ep["channel"] = channel_key
                            ep["scheduled_publish_at"] = publish_at
                            ep["youtube_url"] = video_url
                            ep["status"] = "scheduled"
                    save_history(history)

        if ig_enabled and not skip_render:
            try:
                mod8.publish_reel_from_pack(pack_path, course_cta=course_cta)
            except Exception as ig_err:
                log_line("DUAL_FACTORY", f"[{channel_key}] Aviso Instagram (não afetou YouTube): {ig_err}", "WARN")

        log_line(
            "DUAL_FACTORY",
            f"--- CANAL [{channel_key}] CONCLUÍDO | slug={slug} | tts={tts_used} | dur={total_dur:.1f}s | yt={video_url or 'salvo_local'} | publishAt={publish_at or 'imediato'} ---",
        )
        return True
    except Exception as e:
        log_line("DUAL_FACTORY", f"ERRO no canal [{channel_key}]: {e}", "ERROR")
        log_line("DUAL_FACTORY", traceback.format_exc(), "ERROR")
        return False


def main() -> int:
    parser = argparse.ArgumentParser(description="Fábrica Diária Multi-Canal 2.5D")
    parser.add_argument("--only", default=None, help="Rodar apenas 1 canal específico (ex: pt-BR, pt-BR-corpo)")
    parser.add_argument("--topic", default=None, help="Tema customizado para o episódio")
    parser.add_argument("--slot", type=int, default=None, choices=[1, 2], help="Turno do dia (1=Almoço, 2=Tarde)")
    parser.add_argument("--now", action="store_true", help="Publicar imediatamente (sem agendar)")
    parser.add_argument("--skip-render", action="store_true")
    parser.add_argument("--skip-upload", action="store_true")
    args = parser.parse_args()

    cfg_path = ROOT_DIR / "config" / "channels.json"
    config = json.loads(cfg_path.read_text(encoding="utf-8"))
    channels = config.get("channels", {})

    log_line("DUAL_FACTORY", "============================================================")
    log_line("DUAL_FACTORY", "INICIANDO FÁBRICA DIÁRIA DUAL-CHANNEL (PT-BR + EN-US)")
    log_line("DUAL_FACTORY", "============================================================")

    results = {}
    for ch_key, ch_cfg in channels.items():
        if args.only and ch_key != args.only:
            continue
        if not ch_cfg.get("enabled", True):
            continue
        results[ch_key] = run_channel(
            ch_key,
            ch_cfg,
            skip_render=args.skip_render,
            skip_upload=args.skip_upload,
            custom_topic=args.topic,
            publish_now=args.now,
        )

    ok_count = sum(1 for v in results.values() if v)
    log_line("DUAL_FACTORY", f"RESUMO FINAL: {ok_count}/{len(results)} canais concluídos com sucesso ({results}).")
    return 0 if ok_count == len(results) and len(results) > 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
