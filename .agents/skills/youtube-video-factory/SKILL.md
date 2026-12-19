---
name: youtube-video-factory
description: >-
  Complete end-to-end blueprint and runbook for building, operating, and scaling
  autonomous YouTube Shorts & Instagram Reels video factories (2.5D Three.js
  procedural animation engine + Reddit-style narration engine) with Gemini
  scriptwriting, ElevenLabs/Edge-TTS word-level sync, deterministic FFmpeg
  rendering, ffprobe quality gates, GitHub Actions 24/7 cloud scheduling, and
  the Weekly Judge analytics optimizer. Use when creating a new automated video
  channel, building or extending the 2.5D or Reddit engines, writing high-retention
  Shorts scripts, troubleshooting cloud rendering/OAuth, or adding new channels.
---

# YouTube Video Factory (Motor 2.5D + Estilo Reddit + Nuvem 24/7)

Runbook completo para criar, operar e escalar uma rede autônoma de canais de YouTube Shorts (vídeos verticais 9:16 até 2 minutos) rodando 100% na nuvem gratuita (GitHub Actions) com custo inicial \$0.

## Arquitetura da Fábrica (2 Motores + Juiz)

1. **Motor 1 — Animação 2.5D JSON-Driven (`video-engine-25d/`)**
   - Three.js (toon shading, personagens procedurais articulados, lip-sync, câmera cinemática) + Playwright Chromium headless + FFmpeg pipe.
   - Ideal para: `E se...` (`what_if`), `ISSO ACONTECEU` (`real_stories`), `Manual Do Perigo` (`survival`), `CORPO EXPLICADO` (`body_science`), `JOGADA BILIONÁRIA` (`business`).
   - Detalhes técnicos completos: [engine-25d-architecture.md](./references/engine-25d-architecture.md)

2. **Motor 2 — Histórias Estilo Reddit + Gameplay (`reddit-engine/`)**
   - Card PNG personalizado (Pillow) nos primeiros 3–4s + 10 vozes neurais variadas (5 femininas / 5 masculinas em 1.5×) + legendas 3D arredondadas (`Lilita One`) palavra por palavra (`WordBoundary`) + fundo Minecraft/Subway Surfers sem áudio.
   - Detalhes técnicos completos: [reddit-engine-architecture.md](./references/reddit-engine-architecture.md)

3. **Engenharia de Roteiros & Retenção**
   - Fórmula de gancho de 2s, estrutura de 4 atos, regras anti-slop (aprovação no YPP) e CTAs de funil/curso: [scripts-and-retention.md](./references/scripts-and-retention.md)

4. **Automação 24/7, Blindagem de Produção & Juiz Semanal**
   - Matrix paralela no GitHub Actions, fix de `utf-8-sig` OAuth, `ffprobe` Gatekeeper (`<= 120s`, 9:16, com áudio), jitter anti-spam, curva de crescimento por faixa horária e trava anti-ruído do Juiz: [cloud-hardening-and-judge.md](./references/cloud-hardening-and-judge.md)

---

## Procedimento Rápido: Criar e Pluggar um Novo Canal (5 Passos)

1. **Definir nicho, estilo e horário nobre**
   - Cadastre o canal em `video-engine-25d/config/channels.json` escolhendo `style` (`what_if`, `real_stories`, `survival`, `body_science`, `business`, `versus`) e `schedule_hour_local` (regra de ouro: **1–2h antes do pico**; ex: `10:00`, `10:30`, `15:00`, `16:30`, `17:00`, `18:00`).
   - Adicione a chave do canal nas opções `--channel` de `05_youtube_upload.py` e `06_channel_branding.py` (com descrição e keywords).

2. **Gerar identidade visual nas medidas oficiais**
   - Avatar: `800×800` PNG (leitura nítida em 48×48px no celular, sem texto pequeno).
   - Banner: `2560×1440` PNG mantendo título e elementos principais estritamente na **zona segura central** (`x: 507..2053`, `y: 508..931`).

3. **Autorizar OAuth 1 única vez (local)**
   ```powershell
   python video-engine-25d/pipeline/05_youtube_upload.py --channel <chave> --auth-only
   python video-engine-25d/pipeline/06_channel_branding.py --channel <chave>
   ```
   - Salva `tokens/token_<chave>.json` (ignorado no `.gitignore`).

4. **Subir o Secret criptografado para o GitHub Actions**
   ```powershell
   Get-Content "video-engine-25d\tokens\token_<chave>.json" -Raw | gh secret set YT_TOKEN_<CHAVE>_JSON --repo <usuario>/<repo>
   ```
   - Adicione a chave na `matrix.channel` de `.github/workflows/daily_youtube.yml` e restaure o arquivo do token no step de credenciais.

5. **Validar ponta a ponta antes de confiar no cron**
   - Compilar sintaxe: `python -m py_compile video-engine-25d/pipeline/*.py reddit-engine/*.py`
   - Testar render local sem upload (`--skip-upload` / `--skip-render`) e conferir via `video_validator.validate_short_mp4()`.
   - Disparar 1 execução manual na nuvem (`gh workflow run daily_youtube.yml`) e confirmar status `completed / success`.

---

## Travas Obrigatórias de Produção (Nunca Remover)

- **Pre-flight Auth (`preflight_check_auth`)**: valida o token OAuth **antes** de renderizar. Nunca desperdice 10 min de render com token expirado.
- **Leitura `utf-8-sig`**: sempre carregue tokens OAuth com `encoding="utf-8-sig"` para evitar `JSONDecodeError: Unexpected UTF-8 BOM` em arquivos vindos do PowerShell.
- **Gatekeeper `ffprobe` (`video_validator.py`)**: todo MP4 precisa passar em `9:16` + faixa de áudio válida + `10s <= duração <= 120s` antes de tocar na API do YouTube.
- **SwiftShader no Linux**: `render.py` deve passar `--use-angle=swiftshader` e `--enable-unsafe-swiftshader` quando `os.name != "nt"`.
- **Sanitização de logs (`redact_secrets`)**: nunca imprima chaves de API ou tokens em logs ou tracebacks.
- **Cota YouTube Data API v3 (`10.000 unidades/dia`)**: cada upload custa `1.600` unidades → limite seguro de **6 canais/dia** por projeto no Google Cloud (`9.600` unidades), com o Juiz rodando semanalmente.
