# Automação 24/7 na Nuvem, Blindagem & Juiz Semanal

## 1. Workflows no GitHub Actions (`.github/workflows/`)

1. **`daily_youtube.yml` (08:30 Brasília = `30 11 * * *`):**
   - Roda os 5 canais 2.5D **em paralelo** via `strategy.matrix.channel` (`fail-fast: false`, `timeout-minutes: 25` por canal).
   - `concurrency: group: yt-25d-${{ matrix.channel }}` (`cancel-in-progress: false`) evita colisões de cron.
   - Limpa `.mp4` e `.mp3` temporários após o upload e faz `git pull --rebase origin main && git push` com retry (4 tentativas) para salvar o histórico sem conflito entre runners paralelos.
2. **`daily_reddit.yml` (08:45 Brasília = `45 11 * * *`):**
   - Roda `reddit-engine/reddit_factory.py --mode reddit` com `concurrency: yt-reddit-daily` e `timeout-minutes: 20`.
3. **`update_dashboard.yml` (Domingo 20:00 Brasília = `0 23 * * 0`):**
   - Roda o **Juiz Semanal** (`09_dashboard_collector.py`) consolidando os 6 canais.
   - Espelhado no repositório público `megabrain-analytics` (minutos ilimitados grátis no GitHub Actions), atualizando automaticamente o site no **GitHub Pages** e na **Vercel**.

## 2. Checklist de Blindagem de Produção

| Risco | Proteção Implementada |
| :--- | :--- |
| **Token OAuth expirado (7 dias em modo Testing)** | App em modo Production no Google Cloud + `preflight_check_auth()` aborta em 2s antes do render com log `AUTH_EXPIRED`. |
| **UTF-8 BOM vindo do Windows/PowerShell** | `05_youtube_upload.py` lê tokens com `encoding="utf-8-sig"` + `Credentials.from_authorized_user_info()`. |
| **Estouro de cota (10.000/dia)** | 6 uploads/dia = `9.600` unidades; Juiz roda semanalmente (custo ~18 unidades/semana). |
| **Vazamento de chaves nos logs** | `redact_secrets()` em `common.py` mascara `GEMINI_API_KEY`, `ELEVENLABS_API_KEY`, `IG_ACCESS_TOKEN`, `?key=` e prefixos `sk_`/`AIza`/`AQ.`. |
| **MP4 corrompido, mudo ou > 2 min** | `video_validator.py` (`ffprobe`) valida proporção `9:16`, presença de faixa de áudio e `10s <= duração <= 120s` antes do upload. |
| **Rate limit 429/503 no Gemini ou falta de créditos ElevenLabs** | Fallback multi-modelo (`gemini-3.1-flash-lite` → `gemini-flash-lite-latest` → `gemini-3.5-flash-lite`) com exponential backoff + fallback automático ElevenLabs → Edge-TTS. |
| **Otimização baseada em ruído no Juiz** | Trava anti-ruído: abaixo de **5 vídeos com views** ou **500 views totais**, o Juiz roda em `mode: "observation"` (atualiza o dashboard, mas **não altera** `analyst_insights.json` nem `channels.json`). |
| **Rollback de prompts e horários** | Antes de qualquer alteração ativa, o Juiz salva backup em `data/insights_history/analyst_insights_*.json` e `channels_backup_*.json`. |

## 3. Otimização Automática de Horários pela Curva de Views

- `09_dashboard_collector.py` registra snapshots temporais em `data/views_timeseries.json` e calcula o Δ de views por faixa horária (`manha_06_12`, `tarde_12_18`, `noite_18_24`) para cada canal.
- Em Modo Ativo, o Juiz sugere `recommended_schedules` (entre `09:00` e `21:00`), salva backup e atualiza automaticamente `channels.json` e `analyst_insights.json` (lido também pelo `reddit_factory.py`).
