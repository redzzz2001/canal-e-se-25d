# Arquitetura do Motor Estilo Reddit (`reddit-engine/`)

Motor ultrarrápido (~15–40s de render) para Shorts narrados em 1ª pessoa no estilo relatos virais do Reddit, com card personalizado na abertura, 10 vozes neurais variadas em 1.5×, legendas 3D palavra por palavra e fundo gameplay sem áudio.

## 1. Fluxo do Pipeline (`reddit-engine/reddit_factory.py`)

```text
[Gemini Flash] -> JSON (card_title + story_body 330-390 palavras + gênero 50/50)
       │
       ▼
[Edge-TTS (rate="+50%", boundary="WordBoundary")] -> title.mp3 + body.mp3 + timestamps exatos
       │
       ├──► [Pillow] Desenha título no template PNG oficial (card_template_rei_do_reddit.png)
       ├──► [ASS Writer] Gera legendas Lilita One 3D (2 palavras por bloco, contorno+sombra preta)
       └──► [Background] Sorteia MP4/WEBM local em backgrounds/ OU baixa trecho No-Copyright via yt-dlp
       │
       ▼
[FFmpeg] Corta 1080x1920 mudo (-an) + overlay do Card (0..title_dur) + queima .ass + mixa voz
       │
       ▼
[video_validator.py] Valida ffprobe (9:16, áudio OK, <= 120s) -> [05_youtube_upload.py] Programa no YouTube
```

## 2. Detalhes Técnicos Críticos

- **WordBoundary obrigatório no `edge-tts` v7+:**
  Sem `boundary="WordBoundary"`, o `edge-tts` emite apenas `SentenceBoundary` e o arquivo `.ass` fica vazio (vídeo sem legendas). Sempre usar:
  ```python
  edge_tts.Communicate(text, voice, rate="+50%", pitch=pitch, boundary="WordBoundary")
  ```
- **Alternância de Gênero & 10 Vozes Variadas (1.5×):**
  O gerador lê o `gender` do último episódio em `data/reddit_history.json` e alterna 50/50 entre protagonista mulher e homem, sorteando entre:
  - **Femininas:** `pt-BR-FranciscaNeural` (`+0Hz`, `+5Hz`, `-4Hz`), `en-US-AvaMultilingualNeural`, `en-US-EmmaMultilingualNeural`.
  - **Masculinas:** `pt-BR-AntonioNeural` (`+0Hz`, `+5Hz`, `-5Hz`), `en-US-AndrewMultilingualNeural`, `en-US-BrianMultilingualNeural`.
- **Fonte Estática Arredondada (`Lilita One`):**
  Fontes variáveis podem cair para peso fino no `libass` do Linux. Usar a fonte estática `reddit-engine/assets/fonts/LilitaOne-Regular.ttf` passada via `:fontsdir='...'` no filtro `ass` do FFmpeg garante letras brancas gordinhas com contorno preto (`Outline=10`) e sombra 3D preta sólida (`Shadow=6`, `BackColour=&H00000000`).
- **Card Oficial (`card_template_rei_do_reddit.png`):**
  Redimensionado para `960px` de largura, com quebra de linha em pixels e ajuste automático de fonte (`48px` → `32px`) para centralizar perfeitamente na área branca entre o cabeçalho e o rodapé.
- **Fundos Rotativos sem Copyright:**
  - Localmente: aceita `.mp4`, `.webm`, `.mkv` e `.mov` em `reddit-engine/backgrounds/` (ignorado no `.gitignore`), cortando um trecho aleatório sem áudio (`-an`).
  - Na nuvem (GitHub Actions): sorteia uma URL de `reddit-engine/backgrounds_urls.json` e baixa apenas o trecho necessário via `yt-dlp --download-sections`.
