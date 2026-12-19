---
name: youtube-video-factory
description: >-
  Complete single-file blueprint and runbook for building, operating, and scaling
  autonomous 2.5D animated YouTube Shorts & Instagram Reels channels using the
  Three.js JSON-driven 2.5D procedural animation engine, Gemini scriptwriting,
  ElevenLabs/Edge-TTS word-level audio auto-sync, deterministic Playwright + FFmpeg
  rendering, ffprobe quality gates, GitHub Actions 24/7 parallel cloud scheduling,
  and the Weekly Judge analytics optimizer. Use when creating a new 2.5D animated
  channel, writing high-retention 2.5D scripts, extending the 2.5D engine, or
  troubleshooting cloud rendering and YouTube OAuth uploads.
---

# Fábrica de Animações 2.5D Automáticas (Skill Completa)

Guia definitivo de ponta a ponta para construir, operar e escalar canais automatizados de **animações 2.5D** no YouTube Shorts e Instagram Reels rodando 24/7 na nuvem gratuita (GitHub Actions), sem GPU dedicada e sem violar a política de *Inauthentic Content* do YouTube.

---

## 1. Arquitetura do Motor 2.5D (`video-engine-25d/`)

Motor modular **JSON-driven** (Three.js + Python + Playwright + FFmpeg) onde um único arquivo `projects/<slug>/video.json` controla personagens cartoon 2.5D, cenários, iluminação, props, câmera cinemática, expressões, lip-sync e legendas.

```text
video-engine-25d/
├── engine/
│   ├── index.html                  # Carrega Three.js via importmap e expõe window.renderAtTime(t)
│   └── src/
│       ├── sceneBuilder.js         # Cenários temáticos, luz 3-pontos e props procedurais
│       ├── characterGenerator.js   # Personagens cartoon2d (cabelo, roupa, acessório, expressões)
│       ├── characterSystem.js      # Ações (walk, talk, point, blink) e lip-sync por fonema
│       ├── cameraSystem.js         # Keyframes de câmera com easing (easeInOutCubic/easeOutCubic)
│       └── timelineEngine.js       # Motor determinístico por timestamp t
├── scripts/
│   ├── generate_audio.py           # ElevenLabs /with-timestamps + pitch-shift FFmpeg
│   └── render.py                   # HTTP local + Playwright headless + pipe PNG -> FFmpeg
├── pipeline/
│   ├── common.py                   # .env loader, redact_secrets, Gemini JSON com fallback e backoff
│   ├── 01_trend_scout.py           # YouTube Suggest + Gemini + leitura de analyst_insights.json
│   ├── 02_episode_writer.py        # Gera video.json + metadata.json + saneador estrito de schema
│   ├── 03_audio_and_sync.py        # ElevenLabs / Edge-TTS (WordBoundary) + Auto-Sync determinístico
│   ├── 04_render_and_pack.py       # Render MP4 + Thumbnail Pillow + publish_pack.json
│   ├── 05_youtube_upload.py        # OAuth multi-canal (utf-8-sig) + preflight_check_auth + upload
│   ├── 06_channel_branding.py      # Atualiza descrição e keywords do canal via API
│   ├── 08_instagram_upload.py      # Publicador Instagram Reels via Meta Graph API
│   ├── 09_dashboard_collector.py   # Coletor multi-canal + curva de views + Juiz semanal
│   ├── video_validator.py          # Gatekeeper ffprobe (9:16, áudio, <= 120s)
│   └── run_dual_channel.py         # Orquestrador multi-canal com jitter anti-spam
├── config/channels.json            # Configuração dos canais 2.5D (estilo, TTS, horário, CTA)
└── data/engine_schema.json         # Catálogo oficial suportado pelo motor
```

---

## 2. Schema Oficial do `video.json` (Valores Válidos)

Todo `video.json` gerado por IA deve ser validado/saneado contra estes valores exatos antes do render:

- **Resolução Shorts:** `1080×1920` (`9:16`, `30 fps`, `shading: "toon"`, `cameraMode: "perspective"`).
- **Temas (`environment.theme`):** `park`, `day_street`, `night_street`, `downtown`, `bedroom_lab`, `night`, `reactor`, `fountain`.
- **Props procedurais (`assets.props`):** `procedural_bench`, `procedural_cash_stack`, `procedural_reactor`, `procedural_box`, `procedural_cylinder`, `procedural_sphere`.
- **Personagens `cartoon2d` (`assets.characters`):**
  - `gender`: `male`, `female`
  - `hairStyle`: `short`, `spiky`, `long_wavy`, `side_part`, `bald`, `bob`, `bun`, `curly`, `mohawk`, `pigtails`, `ponytail`
  - `outfit`: `tshirt`, `dress`, `suit`, `hoodie`, `jacket`, `overalls`, `skirt_top`, `striped`, `tank_pocket`
  - `accessory`: `none`, `cap`, `bow`, `sunglasses`, `glasses`, `bandana`, `beanie`, `crown`, `earrings`, `headband`, `headphones`
  - `freckles`: `none`, `dots`, `blush`
  - `expression`: `neutral`, `happy`, `smile`, `surprised`, `angry`, `sad`
  - `action` (em `tracks`): `walk`, `talk`, `point`
- **Elenco padrão (`cast`):** `leo` (protagonista), `max` (amigo), `sofia` (especialista/amiga), `agente` (executivo/autoridade/vilão) + `narrator` (em off).

---

## 3. Engenharia de Roteiros 2.5D (Alta Retenção & Anti-Slop)

1. **Gancho em 2 segundos (Zero saudação):** nunca comece com *"Olá pessoal"* ou introdução lenta. Abra direto no conflito, número extremo ou situação absurda.
2. **Estrutura em 4 Cenas (~50 a 75s):**
   - Cada cena tem `transitionIn` (título de impacto curto, ex: `DIA 1`, `10 MINUTOS`, `A REUNIÃO`) + **2 a 3 falas curtas** (16 a 22 palavras/fala) para ritmo agressivo.
   - **Estilos prontos no roteirista (`01_trend_scout.py` + `02_episode_writer.py`):**
     - `what_if` (`E se...`): escalada exponencial por dias (`DIA 1 → DIA 5 → DIA 15 → DIA 30` + plot twist).
     - `real_stories` (`ISSO ACONTECEU`): histórias reais absurdas em 4 atos (ex: golpes históricos, fugas, Guerra Fria).
     - `survival` (`Manual Do Perigo`): `PERIGO → ERRO FATAL → JEITO CERTO → SEGREDO PARA SAIR VIVO`.
     - `body_science` (`CORPO EXPLICADO`): ciência do corpo em linha do tempo (`10 MIN → 1 HORA → 12 HORAS → DIA 30`).
     - `business` (`JOGADA BILIONÁRIA`): jogadas de gênio e fracassos corporativos bilionários.
3. **Final para comentários:** termine a Cena 4 com uma virada ou pergunta provocativa curta.
4. **Anti-*Inauthentic Content*:** animação 2.5D original com movimento de câmera, expressões sincronizadas, lip-sync e roteiros únicos por canal garante conformidade com a monetização do YouTube (YPP).

---

## 4. Pipeline de Áudio, Auto-Sync & Render Determinístico

1. **Síntese de Voz com Timestamps (`03_audio_and_sync.py`):**
   - Suporta **ElevenLabs** (`/v1/text-to-speech/{voice_id}/with-timestamps`) com **fallback automático para Edge-TTS gratuito** (`edge_tts.Communicate(..., boundary="WordBoundary")`) caso faltem créditos.
   - Aplica pitch-shift por personagem via FFmpeg preservando duração.
2. **Auto-Sync Determinístico (`sync_timings`):**
   - Lê a duração REAL de cada MP3 no `audio/manifest.json` e recalcula automaticamente `startTime`, `duration` de cada fala (pausa natural de `0.28s`), `tracks` de animação/expressão, keyframes de `camera` proporcionais e `absoluteStart` no manifest.
   - Isso elimina cortes abruptos, encavalamento de vozes e silêncios mortos.
3. **Renderização Determinística (`scripts/render.py`):**
   - Sobe servidor HTTP local, abre `engine/index.html?headless=1&project=<slug>` no Chromium headless e executa `await window.renderAtTime(frame / fps)` enviando PNGs via pipe (`image2pipe`) para o FFmpeg, mixando diálogos (`adelay` + `amix` + `alimiter`) e trilha `bgm_cartoon.mp3`.
   - **Windows:** `find_modern_ffmpeg()` evita binários antigos sem filtro `adelay` e seleciona builds modernos.
   - **Linux Cloud (sem GPU):** quando `os.name != "nt"`, adiciona automaticamente `--use-angle=swiftshader` e `--enable-unsafe-swiftshader` para WebGL rodar no Ubuntu do GitHub Actions.

---

## 5. Blindagem de Produção, Nuvem 24/7 & Juiz Semanal

### Travas Obrigatórias (Nunca Remover)
- **Pre-flight Auth (`preflight_check_auth`):** valida o token OAuth **antes** de renderizar; se expirado, aborta em 2s com log claro (`AUTH_EXPIRED`).
- **Leitura `utf-8-sig` nos tokens:** sempre carregar `tokens/token_<canal>.json` com `encoding="utf-8-sig"` + `Credentials.from_authorized_user_info()` para evitar `JSONDecodeError: Unexpected UTF-8 BOM` em secrets vindos do Windows/PowerShell.
- **Gatekeeper `ffprobe` (`video_validator.py`):** bloqueia qualquer upload se o MP4 estiver corrompido, sem áudio, fora de `9:16` ou fora do intervalo `10s <= duração <= 120s`.
- **Sanitização de segredos (`redact_secrets`):** mascara `GEMINI_API_KEY`, `ELEVENLABS_API_KEY`, `IG_ACCESS_TOKEN` e padrões `sk_`/`AIza`/`AQ.`/`?key=` antes de gravar logs.
- **Gemini resiliente (`common.py`):** fallback automático entre modelos Flash (`gemini-3.1-flash-lite` → `gemini-flash-lite-latest` → `gemini-3.5-flash-lite`) com exponential backoff.
- **Anti-Spam (`run_dual_channel.py`):** aplica **jitter aleatório (`-8` a `+14 min`)** nos horários agendados (regra de ouro: programar **1–2h antes do pico**).

### Automação na Nuvem (`.github/workflows/daily_youtube.yml`)
- Roda todo dia às **08:30 (Brasília = `30 11 * * *`)** usando **Matrix Paralela por canal** (`fail-fast: false`, `timeout-minutes: 25`) e `concurrency: group: yt-25d-${{ matrix.channel }}` (`cancel-in-progress: false`).
- Limpa `.mp4`/`.mp3` temporários ao fim do job e salva o histórico com `git pull --rebase origin main && git push` (retry de 4 tentativas).
- **Cota da YouTube Data API v3 (`10.000 unidades/dia`):** cada upload gasta `1.600` unidades → máximo seguro de **6 canais/dia** por projeto no Google Cloud.

### Juiz Semanal & Dashboard (`09_dashboard_collector.py` + `dashboard/index.html`)
- Roda **todo domingo às 20:00 (Brasília = `0 23 * * 0`)** coletando views, inscritos, likes, comentários, engajamento, melhor vídeo e **curva de crescimento por faixa horária** (`data/views_timeseries.json`).
- **Trava anti-ruído:** abaixo de **5 vídeos com views** ou **500 views acumuladas**, entra em `mode: "observation"` (atualiza o dashboard sem sobrescrever `analyst_insights.json` nem `channels.json`).
- **Versionamento/Rollback:** antes de qualquer atualização ativa, salva snapshot em `data/insights_history/analyst_insights_*.json` e `channels_backup_*.json`.

---

## 6. Checklist Rápido: Adicionar um Novo Canal 2.5D

1. Cadastre o canal em `video-engine-25d/config/channels.json` (`style`, `tts_primary`, `schedule_hour_local`, `course_cta`).
2. Inclua a chave em `--channel` de `05_youtube_upload.py` e adicione descrição/keywords em `06_channel_branding.py`.
3. Crie Avatar (`800×800`) e Banner (`2560×1440`, zona segura central `x: 507..2053`, `y: 508..931`).
4. Autorize 1 vez localmente e suba o Secret para o GitHub:
   ```powershell
   python video-engine-25d/pipeline/05_youtube_upload.py --channel <chave> --auth-only
   python video-engine-25d/pipeline/06_channel_branding.py --channel <chave>
   Get-Content "video-engine-25d\tokens\token_<chave>.json" -Raw | gh secret set YT_TOKEN_<CHAVE>_JSON --repo <user>/<repo>
   ```
5. Adicione `<chave>` na `matrix.channel` de `.github/workflows/daily_youtube.yml`, valide com `python -m py_compile video-engine-25d/pipeline/*.py`, faça `git push` e rode 1 teste com `gh workflow run daily_youtube.yml`.
