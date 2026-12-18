#!/usr/bin/env python3
"""
Agente 4 — Produção & Empacotamento (04_render_and_pack.py)
1. Renderiza o vídeo final MP4 usando scripts/render.py
2. Extrai o frame de maior impacto e gera thumbnail automática com texto CTR (Pillow)
3. Monta `output/<slug>_publish_pack.json` e atualiza `data/episodes_history.json`
"""

from __future__ import annotations

import argparse
import datetime
import json
import shutil
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import (
    OUTPUT_DIR,
    PROJECTS_DIR,
    ROOT_DIR,
    load_history,
    log_line,
    save_history,
)


def create_thumbnail(mp4_path: Path, thumb_path: Path, headline: str) -> None:
    """Extrai frame do MP4 e aplica texto de alto contraste via Pillow."""
    raw_frame = thumb_path.with_suffix(".raw.png")
    if shutil.which("ffmpeg"):
        cmd = [
            "ffmpeg", "-y", "-ss", "00:00:08", "-i", str(mp4_path),
            "-frames:v", "1", "-q:v", "2", str(raw_frame),
        ]
        res = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        if res.returncode != 0 or not raw_frame.exists():
            # Fallback para o frame aos 2s
            subprocess.run(
                ["ffmpeg", "-y", "-ss", "00:00:02", "-i", str(mp4_path), "-frames:v", "1", str(raw_frame)],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )

    if not raw_frame.exists():
        log_line("RENDER_PACK", "Não foi possível extrair frame para thumbnail.", "WARN")
        return

    try:
        from PIL import Image, ImageDraw, ImageFont

        img = Image.open(raw_frame).convert("RGBA")
        w, h = img.size
        overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        draw = ImageDraw.Draw(overlay)

        # Faixa escura superior suave para leitura do texto
        banner_h = int(h * 0.22)
        draw.rectangle([(0, 0), (w, banner_h)], fill=(12, 14, 22, 185))

        font_size = max(48, int(w * 0.085))
        font = None
        for candidate in [
            "C:/Windows/Fonts/impact.ttf",
            "C:/Windows/Fonts/arialbd.ttf",
            "C:/Windows/Fonts/segoeuib.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        ]:
            if Path(candidate).exists():
                font = ImageFont.truetype(candidate, font_size)
                break
        if font is None:
            font = ImageFont.load_default()

        text = headline.upper().strip()
        bbox = draw.textbbox((0, 0), text, font=font)
        tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
        tx = max(24, (w - tw) // 2)
        ty = max(24, (banner_h - th) // 2)

        # Contorno preto + texto amarelo vibrante
        draw.text(
            (tx, ty),
            text,
            font=font,
            fill=(255, 220, 40, 255),
            stroke_width=max(4, font_size // 14),
            stroke_fill=(0, 0, 0, 255),
        )

        final_img = Image.alpha_composite(img, overlay).convert("RGB")
        final_img.save(thumb_path, format="PNG")
        raw_frame.unlink(missing_ok=True)
        log_line("RENDER_PACK", f"Thumbnail gerada: {thumb_path.name}")
    except Exception as e:
        raw_frame.replace(thumb_path)
        log_line("RENDER_PACK", f"Thumbnail salva sem overlay Pillow ({e}): {thumb_path.name}", "WARN")


def render_and_pack(project: str, crf: int = 18, preset: str = "fast", skip_render: bool = False) -> Path:
    proj_dir = PROJECTS_DIR / project
    meta_path = proj_dir / "metadata.json"
    meta = json.loads(meta_path.read_text(encoding="utf-8")) if meta_path.exists() else {"title": project}

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    mp4_path = OUTPUT_DIR / f"{project}.mp4"
    thumb_path = OUTPUT_DIR / f"{project}_thumb.png"
    pack_path = OUTPUT_DIR / f"{project}_publish_pack.json"

    if not skip_render:
        cmd = [
            sys.executable,
            str(ROOT_DIR / "scripts" / "render.py"),
            "--project", project,
            "--crf", str(crf),
            "--preset", preset,
            "--output", str(mp4_path),
        ]
        log_line("RENDER_PACK", f"Iniciando render MP4: {project} (crf={crf}, preset={preset})...")
        res = subprocess.run(cmd, cwd=str(ROOT_DIR))
        if res.returncode != 0:
            raise RuntimeError(f"render.py falhou com código {res.returncode}")

    if mp4_path.exists():
        create_thumbnail(mp4_path, thumb_path, meta.get("thumbnail_text") or meta.get("title", project))

    publish_pack = {
        "project": project,
        "created_at": datetime.datetime.now().isoformat(timespec="seconds"),
        "video_file": str(mp4_path),
        "thumbnail_file": str(thumb_path) if thumb_path.exists() else None,
        "title": meta.get("title", project),
        "alt_titles": meta.get("alt_titles", []),
        "description": meta.get("description", ""),
        "tags": meta.get("tags", []),
        "hashtags": meta.get("hashtags", []),
        "status": "ready_to_upload",
    }
    pack_path.write_text(json.dumps(publish_pack, indent=2, ensure_ascii=False), encoding="utf-8")

    # Registra no histórico para não repetir o tema
    history = load_history()
    episodes = [ep for ep in history.get("episodes", []) if ep.get("slug") != project]
    episodes.append(
        {
            "slug": project,
            "title": publish_pack["title"],
            "lang": meta.get("lang", "pt-BR"),
            "aspect": meta.get("aspect", "9:16"),
            "created_at": publish_pack["created_at"],
            "video_file": str(mp4_path),
            "status": "rendered" if mp4_path.exists() else "script_only",
        }
    )
    history["episodes"] = episodes
    save_history(history)
    log_line("RENDER_PACK", f"Pacote de publicação pronto: {pack_path.name}")
    return pack_path


def main() -> int:
    parser = argparse.ArgumentParser(description="Agente de Produção e Empacotamento")
    parser.add_argument("--project", required=True)
    parser.add_argument("--crf", type=int, default=18)
    parser.add_argument("--preset", default="fast")
    parser.add_argument("--skip-render", action="store_true")
    args = parser.parse_args()

    render_and_pack(args.project, crf=args.crf, preset=args.preset, skip_render=args.skip_render)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
