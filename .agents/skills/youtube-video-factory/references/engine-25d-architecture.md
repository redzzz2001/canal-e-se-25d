# Arquitetura do Motor 2.5D (`video-engine-25d/`)

Motor modular **JSON-driven** construído em **Three.js + Python + Playwright + FFmpeg**, projetado para produzir animações 2.5D originais (estilo cartoon toon-shaded) sem GPU dedicada e sem violar a política de *Inauthentic Content* do YouTube.

## 1. Estrutura de Pastas

```text
video-engine-25d/
├── engine/
│   ├── index.html              # Carrega Three.js via importmap e expõe window.renderAtTime(t)
│   └── src/
│       ├── sceneBuilder.js     # Cenários temáticos, iluminação 3-pontos e props procedurais
│       ├── characterGenerator.js # Personagens cartoon2d (cabelo, roupa, acessório, expressões)
│       ├── characterSystem.js  # Animações (walk, talk, point, blink) e lip-sync por fonema
│       ├── cameraSystem.js     # Keyframes de câmera com easing (easeInOutCubic, easeOutCubic)
│       └── timelineEngine.js   # Orquestração determinística por timestamp t
├── scripts/
│   ├── generate_audio.py       # ElevenLabs /with-timestamps + pitch-shift FFmpeg
│   └── render.py               # Servidor HTTP local + Playwright headless + pipe PNG -> FFmpeg
├── pipeline/
│   ├── common.py               # .env loader, redact_secrets, Gemini JSON com fallback e backoff
│   ├── 01_trend_scout.py       # YouTube Suggest + Gemini + leitura de analyst_insights.json
│   ├── 02_episode_writer.py    # Gera video.json + metadata.json + saneador estrito de schema
│   ├── 03_audio_and_sync.py    # ElevenLabs / Edge-TTS (WordBoundary) + Auto-Sync de tempos
│   ├── 04_render_and_pack.py   # Render MP4 + Thumbnail Pillow + publish_pack.json
│   ├── 05_youtube_upload.py    # OAuth multi-canal (utf-8-sig) + preflight_check_auth + upload
│   ├── 06_channel_branding.py  # Atualiza descrição e keywords do canal via API
│   ├── 08_instagram_upload.py  # Publicador Instagram Reels via Meta Graph API
│   ├── 09_dashboard_collector.py # Coletor multi-canal + curva de views + Juiz semanal
│   ├── video_validator.py      # Gatekeeper ffprobe (9:16, áudio, <= 120s)
│   └── run_dual_channel.py     # Orquestrador multi-canal com jitter anti-spam
├── config/channels.json        # Configuração de todos os canais (estilo, TTS, horário, CTA)
└── data/engine_schema.json     # Catálogo oficial de temas, props, roupas e expressões
```

## 2. Schema Suportado pelo Motor (`engine_schema.json`)

Sempre valide todo `video.json` gerado por LLM contra estes valores exatos antes de renderizar:
- **Temas (`environment.theme`):** `park`, `day_street`, `night_street`, `downtown`, `bedroom_lab`, `night`, `reactor`, `fountain`
- **Props procedurais:** `procedural_bench`, `procedural_cash_stack`, `procedural_reactor`, `procedural_box`, `procedural_cylinder`, `procedural_sphere`
- **Expressões:** `neutral`, `happy`, `smile`, `surprised`, `angry`, `sad`
- **Ações:** `walk`, `talk`, `point`
- **Elenco padrão (`cast`):** `leo` (protagonista), `max` (amigo), `sofia` (especialista/amiga), `agente` (executivo/autoridade/vilão) + `narrator` (em off).

## 3. Auto-Sync Determinístico (Segredo da Sincronia Perfeita)

LLMs não acertam a duração real de uma fala em segundos. O pipeline resolve isso em 2 etapas:
1. `02_episode_writer.py` gera o `video.json` com durações estimadas e vincula cada `track` ao `dialogueId`.
2. `03_audio_and_sync.py` gera os MP3s reais (ElevenLabs ou Edge-TTS com `boundary="WordBoundary"`), grava `audio/manifest.json` e executa `sync_timings()`:
   - Recalcula `startTime` e `duration` de cada fala com pausas naturais (`0.28s` entre falas, `0.25s` após `transitionIn`, `0.65s` no final).
   - Alinha todos os `tracks` de expressão/ação ao `startTime` real de cada fala.
   - Escala os keyframes de `camera` proporcionalmente à duração real de cada cena.
   - Reescreve `absoluteStart` em `manifest.json` para o FFmpeg mixar com `adelay` exato em milissegundos.

## 4. Renderização Determinística (Windows & Linux Cloud)

- `render.py` sobe um servidor HTTP temporário, abre `engine/index.html?headless=1&project=<slug>` no Chromium headless e chama `await window.renderAtTime(frame / fps)` frame a frame, enviando os PNGs via `stdin` (`image2pipe`) direto para o FFmpeg.
- **FFmpeg Moderno no Windows:** `find_modern_ffmpeg()` ignora binários antigos em `Python\Scripts\ffmpeg.exe` (que não têm o filtro `adelay`) e seleciona builds modernos (WinGet/Gyan).
- **WebGL sem GPU no GitHub Actions (Ubuntu):** quando `os.name != "nt"`, `render.py` adiciona `--use-angle=swiftshader` e `--enable-unsafe-swiftshader` para renderizar Three.js por software de forma confiável.
