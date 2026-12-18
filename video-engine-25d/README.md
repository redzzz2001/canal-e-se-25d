# Video Engine 2.5D (JSON-Driven + ElevenLabs + MP4)

Engine modular de vídeos **2.5D em código** (Three.js + Python) onde um único arquivo `video.json` controla personagens 3D (`.glb`/`.gltf` ou fallback procedural articulado), texturas, props, cenários em 3 camadas (fundo, meio, frente), iluminação de 3 pontos, câmera cinemática, narração via **ElevenLabs API** (com timestamps palavra por palavra para legendas e lip-sync) e exportação determinística em **MP4** (Playwright + FFmpeg).

---

## 1. Pré-requisitos e Instalação

Certifique-se de ter **Python 3.10+** e **FFmpeg** no `PATH`.

```bash
cd video-engine-25d

# 1. Crie e ative um ambiente virtual (opcional, recomendado)
python -m venv .venv
# Windows (PowerShell):
.\.venv\Scripts\Activate.ps1
# Linux / macOS:
# source .venv/bin/activate

# 2. Instale o Playwright e o navegador Chromium headless
pip install playwright
playwright install chromium

# 3. Configure sua chave da ElevenLabs
copy .env.example .env
# Edite o arquivo .env e preencha ELEVENLABS_API_KEY=...
```

> Os scripts Python usam apenas a biblioteca padrão + `playwright` (sem dependências pesadas adicionais) e o Three.js é carregado diretamente via `importmap` em `engine/index.html`.

---

## 2. Preview Interativo no Navegador (Editor 2.5D)

Sirva a raiz `video-engine-25d/` com um servidor HTTP local:

```bash
python -m http.server 8000
```

Abra no navegador:

```
http://127.0.0.1:8000/engine/index.html?project=demo
```

Recursos do Editor (todos fora do `<canvas>`):
- **Recarregar JSON**: edite `projects/demo/video.json` e clique em *Recarregar JSON*.
- **Timeline / Scrubber / Play-Pause**: controle determinístico (`Espaço` alterna Play/Pause) e seletor de aspecto `16:9` (1920x1080) ou `9:16` (1080x1920).
- **Modo Câmera Livre (OrbitControls)**: navegue livremente e clique em **Copiar Keyframe de Câmera** para colar direto no `video.json`.
- **Importação Rápida (Drag & Drop)**: arraste `.glb`/`.gltf` ou texturas `.png`/`.jpg`/`.webp` para testar na cena e copiar o trecho JSON pronto.
- **Exportar WebM**: gravação rápida direto no navegador via `captureStream` + `MediaRecorder`.

---

## 3. Gerar Vozes e Timestamps (ElevenLabs)

Após preencher `ELEVENLABS_API_KEY` no `.env`:

```bash
python scripts/generate_audio.py --project demo
```

O script:
1. Lê todas as falas em `projects/demo/video.json`.
2. Chama `POST /v1/text-to-speech/{voice_id}/with-timestamps`.
3. Salva os MP3s e `projects/demo/audio/manifest.json` com timestamps exatos por palavra (usados automaticamente para legendas destacadas e lip-sync).

Para regerar áudios já existentes:

```bash
python scripts/generate_audio.py --project demo --force
```

---

## 4. Renderização Determinística para MP4

```bash
python scripts/render.py --project demo
```

Opções extras:

```bash
python scripts/render.py --project demo --crf 16 --preset slow --output output/demo_hq.mp4
```

O `render.py`:
- Sobe um servidor HTTP temporário na raiz do projeto.
- Abre `engine/index.html?headless=1&project=demo` em Chromium headless com a resolução exata do `video.json`.
- Chama `await window.renderAtTime(t)` frame a frame (`t = frame / fps`).
- Envia os PNGs via pipe direto para o FFmpeg, mixando automaticamente os MP3s da ElevenLabs e a trilha `assets.audio.bgm` (se existir) em `output/<projeto>.mp4`.

---

## 5. Adicionando Assets Próprios

- **Personagens 3D**: coloque arquivos `.glb`/`.gltf` em `assets/characters/` e referencie em `assets.characters` no `video.json`. Todo `.glb` tem sua base normalizada automaticamente para `y = 0`. Se o arquivo não existir, o motor gera automaticamente um personagem 3D procedural articulado.
- **Texturas / Planos 2.5D**: coloque `.png`/`.jpg`/`.webp` em `assets/textures/`.
- **Props 3D**: coloque `.glb` em `assets/props/` ou use `procedural_box`, `procedural_cylinder`, `procedural_sphere`.
- **Áudio / Trilha**: coloque MP3s em `assets/audio/` e configure `assets.audio.bgm`.
