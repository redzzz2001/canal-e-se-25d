#!/usr/bin/env python3
"""
Exportação determinística frame a frame para MP4 usando Playwright (Chromium headless) + FFmpeg.
Chama window.renderAtTime(t) para cada frame e mixa automaticamente os áudios
gerados pela ElevenLabs (manifest.json) e a trilha sonora (bgm) se presentes.

Uso:
    python scripts/render.py --project demo
    python scripts/render.py --project demo --crf 18 --preset medium
"""

import argparse
import functools
import http.server
import json
import os
import shutil
import socketserver
import subprocess
import sys
import threading
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent


def find_modern_ffmpeg() -> str | None:
    """Encontra um executável ffmpeg moderno (com suporte ao filtro adelay), evitando binários antigos de 2013."""
    candidates: list[str] = []
    # 1. Procura todos os ffmpeg no PATH
    path_env = os.environ.get("PATH", "")
    exe_name = "ffmpeg.exe" if os.name == "nt" else "ffmpeg"
    for entry in path_env.split(os.pathsep):
        p = Path(entry.strip().strip('"')) / exe_name
        if p.is_file():
            candidates.append(str(p))

    # Prioriza builds modernos (WinGet / Gyan / yt-dlp) antes de Python\Scripts
    candidates.sort(key=lambda c: (1 if "Python" in c and "Scripts" in c else 0, c))
    seen: set[str] = set()
    for cand in candidates:
        if cand in seen:
            continue
        seen.add(cand)
        try:
            res = subprocess.run([cand, "-hide_banner", "-filters"], capture_output=True, text=True, timeout=5)
            if "adelay" in res.stdout:
                return cand
        except Exception:
            continue
    return shutil.which("ffmpeg")


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def start_local_server(directory: Path) -> tuple[socketserver.TCPServer, int]:
    handler = functools.partial(QuietHandler, directory=str(directory))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, port


def build_ffmpeg_command(
    ffmpeg_bin: str,
    width: int,
    height: int,
    fps: int,
    total_duration: float,
    output_path: Path,
    audio_tracks: list[tuple[Path, float, float]],
    crf: int,
    preset: str,
) -> list[str]:
    """
    Constrói o comando FFmpeg que lê PNGs via stdin e mixa diálogos + BGM.
    audio_tracks: lista de (caminho_arquivo, delay_segundos, volume)
    """
    cmd = [
        ffmpeg_bin,
        "-y",
        "-f",
        "image2pipe",
        "-vcodec",
        "png",
        "-framerate",
        str(fps),
        "-i",
        "-",
    ]

    for audio_path, _, _ in audio_tracks:
        cmd.extend(["-i", str(audio_path)])

    if audio_tracks:
        filter_parts = []
        mix_labels = []
        for idx, (_, delay_sec, volume) in enumerate(audio_tracks, start=1):
            delay_ms = max(0, int(round(delay_sec * 1000)))
            label = f"a{idx}"
            filter_parts.append(
                f"[{idx}:a]adelay={delay_ms}|{delay_ms},volume={volume:.3f}[{label}]"
            )
            mix_labels.append(f"[{label}]")

        if len(mix_labels) == 1:
            filter_parts.append(f"{mix_labels[0]}apad=whole_dur={total_duration:.3f}[aout]")
        else:
            joined = "".join(mix_labels)
            filter_parts.append(
                f"{joined}amix=inputs={len(mix_labels)}:duration=longest:dropout_transition=0:normalize=0,"
                f"alimiter=limit=0.95,apad=whole_dur={total_duration:.3f}[aout]"
            )

        cmd.extend(["-filter_complex", ";".join(filter_parts)])
        cmd.extend(["-map", "0:v", "-map", "[aout]"])
        cmd.extend(["-c:a", "aac", "-b:a", "192k", "-t", f"{total_duration:.3f}"])
    else:
        cmd.extend(["-map", "0:v"])

    cmd.extend(
        [
            "-c:v",
            "libx264",
            "-preset",
            preset,
            "-crf",
            str(crf),
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            str(output_path),
        ]
    )
    return cmd


def collect_audio_tracks(project_name: str, config: dict) -> list[tuple[Path, float, float]]:
    tracks: list[tuple[Path, float, float]] = []

    # 1. Diálogos gerados pela ElevenLabs (manifest.json)
    manifest_path = ROOT_DIR / "projects" / project_name / "audio" / "manifest.json"
    if manifest_path.exists():
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        for entry in manifest.get("dialogues", {}).values():
            rel = entry.get("file", "").lstrip("/")
            audio_file = ROOT_DIR / rel
            if audio_file.exists():
                tracks.append((audio_file, float(entry.get("absoluteStart", 0.0)), 1.0))

    # 2. Trilha sonora (BGM) opcional
    bgm = config.get("assets", {}).get("audio", {}).get("bgm")
    if bgm and bgm.get("path"):
        bgm_path = ROOT_DIR / bgm["path"].lstrip("/")
        if bgm_path.exists():
            tracks.append((bgm_path, 0.0, float(bgm.get("volume", 0.15))))

    return tracks


def main() -> int:
    parser = argparse.ArgumentParser(description="Renderiza vídeo 2.5D determinístico para MP4.")
    parser.add_argument("--project", default="demo", help="Nome do projeto em projects/ (padrão: demo)")
    parser.add_argument("--crf", type=int, default=18, help="Qualidade H.264 CRF (padrão: 18)")
    parser.add_argument("--preset", default="medium", help="Preset x264 (padrão: medium)")
    parser.add_argument("--output", default=None, help="Caminho customizado do MP4 de saída")
    args = parser.parse_args()

    ffmpeg_bin = find_modern_ffmpeg()
    if ffmpeg_bin is None:
        print("[ERRO] FFmpeg não encontrado no PATH.", file=sys.stderr)
        return 1

    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print(
            "[ERRO] Playwright não instalado. Execute:\n"
            "  pip install playwright\n"
            "  playwright install chromium",
            file=sys.stderr,
        )
        return 1

    video_json_path = ROOT_DIR / "projects" / args.project / "video.json"
    if not video_json_path.exists():
        print(f"[ERRO] Projeto não encontrado: {video_json_path}", file=sys.stderr)
        return 1

    config = json.loads(video_json_path.read_text(encoding="utf-8"))
    meta = config.get("meta", {})
    width = int(meta.get("width", 1920))
    height = int(meta.get("height", 1080))
    fps = int(meta.get("fps", 30))
    total_duration = sum(float(s.get("duration", 5.0)) for s in config.get("scenes", [])) or 5.0
    total_frames = int(round(total_duration * fps))

    output_dir = ROOT_DIR / "output"
    output_dir.mkdir(parents=True, exist_ok=True)
    output_path = Path(args.output) if args.output else (output_dir / f"{args.project}.mp4")

    audio_tracks = collect_audio_tracks(args.project, config)
    ffmpeg_cmd = build_ffmpeg_command(
        ffmpeg_bin=ffmpeg_bin,
        width=width,
        height=height,
        fps=fps,
        total_duration=total_duration,
        output_path=output_path,
        audio_tracks=audio_tracks,
        crf=args.crf,
        preset=args.preset,
    )

    server, port = start_local_server(ROOT_DIR)
    url = f"http://127.0.0.1:{port}/engine/index.html?headless=1&project={args.project}"

    print(f"[RENDER] Projeto: {args.project} | {width}x{height} @ {fps}fps | {total_duration:.2f}s ({total_frames} frames)")
    print(f"[RENDER] Faixas de áudio detectadas: {len(audio_tracks)}")

    ffmpeg_proc = subprocess.Popen(
        ffmpeg_cmd,
        stdin=subprocess.PIPE,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
    )

    stderr_chunks: list[bytes] = []

    def _drain_stderr(pipe) -> None:
        try:
            for chunk in iter(lambda: pipe.read(4096), b""):
                stderr_chunks.append(chunk)
        except Exception:
            pass

    stderr_thread = threading.Thread(target=_drain_stderr, args=(ffmpeg_proc.stderr,), daemon=True)
    stderr_thread.start()

    try:
        with sync_playwright() as p:
            launch_args = [
                "--use-gl=angle",
                "--enable-webgl",
                "--ignore-gpu-blocklist",
                "--no-sandbox",
            ]
            if os.name != "nt":
                # Necessário em servidores Linux headless sem GPU física (ex: GitHub Actions)
                launch_args.extend(["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
            browser = p.chromium.launch(
                headless=True,
                args=launch_args,
            )
            page = browser.new_page(viewport={"width": width, "height": height}, device_scale_factor=1)
            page.goto(url, wait_until="networkidle")
            page.wait_for_function("() => window.__ENGINE_READY__ === true", timeout=30000)

            for frame_idx in range(total_frames):
                t = frame_idx / fps
                page.evaluate("async (time) => { await window.renderAtTime(time); }", t)
                png_bytes = page.screenshot(type="png")
                ffmpeg_proc.stdin.write(png_bytes)

                if frame_idx % max(1, fps // 2) == 0 or frame_idx == total_frames - 1:
                    pct = ((frame_idx + 1) / total_frames) * 100
                    print(f"\r[RENDER] Frame {frame_idx + 1}/{total_frames} ({pct:5.1f}%) | t={t:.2f}s", end="", flush=True)

            print()
            browser.close()
    except BrokenPipeError:
        print("\n[ERRO] FFmpeg fechou o pipe antes do término dos frames.", file=sys.stderr)
    finally:
        if ffmpeg_proc.stdin:
            try:
                ffmpeg_proc.stdin.close()
            except Exception:
                pass
        ret = ffmpeg_proc.wait()
        stderr_thread.join(timeout=5)
        stderr_out = b"".join(stderr_chunks).decode("utf-8", errors="replace")
        server.shutdown()

    if ret != 0:
        print(f"[ERRO] FFmpeg falhou (código {ret}):\n{stderr_out}", file=sys.stderr)
        return ret

    print(f"[OK] Vídeo exportado com sucesso: {output_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
