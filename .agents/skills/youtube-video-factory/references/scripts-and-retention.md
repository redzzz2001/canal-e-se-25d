# Engenharia de Roteiros, Retenção & Monetização

## 1. Regras de Retenção para Shorts (Algoritmo YouTube 2026)

1. **Regra dos 2 Segundos (Zero Saudação):**
   - Nunca comece com *"Olá pessoal"*, *"Você já se perguntou..."* ou contextualização lenta.
   - Abra imediatamente no conflito, número extremo ou absurdo real:
     - *What If:* `"Um botão no seu celular promete dobrar seu QI todo dia. Você apertaria?"`
     - *Histórias Reais:* `"Esse homem vendeu a Torre Eiffel que nem era dele por uma mala de dinheiro — e voltou 6 meses depois para vender de novo."`
     - *Sobrevivência:* `"O cabo do elevador acabou de arrebentar. Você tem 3 segundos para não morrer."`
     - *Negócios:* `"Em 2000, o dono da Blockbuster riu na cara da Netflix e recusou comprar a empresa por 50 milhões."`
     - *Corpo:* `"Nos primeiros 10 minutos depois de um energético, algo bizarro já está acontecendo no seu coração."`
2. **Estrutura em 4 Atos com Micro-Viradas:**
   - **Ato 1 (0–12s):** Gancho + início imediato.
   - **Ato 2 (12–28s):** Escalada / o plano / o erro que 99% cometem.
   - **Ato 3 (28–45s):** Clímax tenso / a virada inesperada.
   - **Ato 4 (45–60s):** Desfecho absurdo + pergunta direta para disparar comentários.
3. **Duração Alvo Estrita (`<= 120s`):**
   - Motor 2.5D: 4 cenas, 2–3 falas curtas (16–22 palavras/fala) → **50 a 75 segundos**.
   - Motor Reddit (1.5×): 330 a 390 palavras → **1m30s a 1m55s** (estritamente abaixo de 2 minutos, validado por `ffprobe`).
4. **Conformidade com YouTube (Anti-*Inauthentic Content*):**
   - Animação 2.5D original com personagens articulados, câmera dinâmica, lip-sync e narrativas estruturadas evita bloqueio por "conteúdo repetitivo/slideshows de IA".
   - Sempre manter variação real entre os 6 canais (temas, vozes, estrutura de atos e horários com jitter).

## 2. Grade de Horários Nobres (Regra de 1–2h Antes do Pico)

O YouTube precisa de 1 a 2 horas após a publicação para indexar e testar o Short na prateleira. Postar na hora exata do pico desperdiça a janela.
- **Manhã / Almoço:** `10:00–12:00` (validado ao vivo: pico imediato no feed!)
- **Tarde / Pré-Noite:** `15:00–18:00` (chega quente na janela de ouro `18:00–21:00`)
- **Jitter Anti-Spam:** o agendador soma um deslocamento aleatório entre `-8` e `+14` minutos em cada vídeo para evitar horários redondos robóticos (`:00`).

## 3. Funil de Monetização Rápida (Além do AdSense)

- **AdSense / YPP:** escala no médio prazo (especialmente em canais de alto RPM como `JOGADA BILIONÁRIA` e `CORPO EXPLICADO`).
- **Produto Digital Próprio (Dia 1):**
  - Vídeos virais geram comentários orgânicos perguntando *"qual app/IA você usa?"*.
  - Legenda + comentário fixado + bio do Instagram direcionam para a página de vendas (`curso-fabrica-25d/index.html`, hospedada grátis no GitHub Pages/Vercel) conectada ao checkout PIX/Cartão (Kiwify/Hotmart).
