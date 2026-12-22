---
name: viral-cutaway-explainer
description: Cria roteiros, ganchos e vídeos curtos verticais (9:16) no formato viral de engenharia, ciência, construção, sobrevivência e DIY em 3D/2.5D com corte transversal e personagem estilo Feijãozinho (inspirado em "Como um telhado funciona", "Como o elevador funciona", "Máquina de Raio-X", "Fazenda de Patos" e "Abrigo na Floresta"). Use sempre que for criar vídeos explicativos visuais de alta retenção para YouTube Shorts, Reels ou TikTok.
---

# Skill: Fórmula Universal de Vídeo Viral 3D Explicativo (Engenharia, Construção, Ciência & DIY)

Esta skill ensina agentes a roteirizar e dirigir vídeos curtos verticais (**9:16, 55s a 90s**) de altíssima retenção usando **corte transversal 3D**, **visualização de forças invisíveis** e **personagem Feijãozinho 3D** em qualquer tema:
- **Construção & Arquitetura:** como um telhado funciona, ponte, túnel, barragem, fundação de prédio.
- **Engenharia & Máquinas:** elevador (cabos, contrapeso e freios), motor a combustão, freio ABS, turbina de avião.
- **Ciência & Medicina:** máquina de Raio-X, ressonância, como o coração bombeia, vacina.
- **DIY & Sobrevivência:** abrigo na floresta, fazenda de patos, piscina natural, aquaponia, poço artesiano.

---

## 1. Estilo Visual & Linguagem de Direção

- **Formato:** Vertical `1080x1920` (9:16) @ `30fps`, **55s a 90s**.
- **Estética:** 3D cel-shaded com contorno preto grosso uniforme (*"3D que parece 2D desenhado"*) + personagem **Feijãozinho 3D** articulado e expressivo vivendo a situação na prática.
- **Corte Transversal & Zoom Macro → Micro:**
  - Comece na cena cotidiana (casa, prédio, hospital, floresta, quintal).
  - **Corte a estrutura ao meio** para revelar o mecanismo interno (madeiramento do telhado, poço do elevador, interior do tubo de Raio-X, camadas do solo/abrigo).
  - **Torne o invisível visível:** use setas 3D de força (`↓ 3 TONELADAS`), partículas (gotas de chuva, fótons de Raio-X, elétrons, bolhas de O₂, calor/frio) e pílulas de estado (`• GOTEIRA`, `• ELETROÍMÃ`, `COM ELETRICIDADE / FREIO DESATIVADO`).
- **Ritmo:** Zero telas pretas. A cada **4–6 segundos** acontece uma mudança física na tela (falha, peça nova encaixando, zoom interno, virada de clima/noite ou teste de estresse).
- **Legendas (`patos_viral` ou `1–3 palavras`):**
  - Fonte arredondada com contorno preto grosso, destaque amarelo na palavra falada, posicionada no terço inferior sem tampar o mecanismo principal.
- **Callouts & Pílulas:**
  - Pílulas brancas/coloridas com bolinha (`• FRESTAS`, `• CABO FINO`, `• 3 TONELADAS`) apontando direto para a peça + títulos grandes no topo livre (`CALHA`, `BIOFILTRO`, `OVOS TODO DIA!`).

---

## 2. Modelos de Gancho (Primeiros 3 Segundos)

O gancho sempre começa com **uma situação cotidiana + um problema físico real** usando *"Se você..."*:

- **Construção:** *"Se você construir uma casa com teto reto e chover, a água acumula e vira goteira na hora!"*
- **Máquinas:** *"Se o cabo de um elevador arrebentar no 6º andar, por que a cabine NÃO despenca?"*
- **Ciência/Medicina:** *"Se você quebrar o pé na obra, como a máquina de Raio-X vê seu osso sem cortar a pele?"*
- **Sobrevivência:** *"Se você montar um abrigo na floresta direto no chão, o frio da terra suga todo o seu calor à noite!"*
- **DIY/Ecossistema:** *"Cave um buraco, encha de água e tenha uma fazenda de patos no quintal!"*

---

## 3. Estrutura Universal de 8 a 10 Blocos (Loop Problema → Engenharia)

Qualquer tema segue este esqueleto exato:

1. **Gancho Cotidiano (0–5s):** Feijãozinho sofre ou inicia a ação (chuva na laje, subindo escada, pé quebrado, noite na floresta).
2. **A Solução Ingênua Falha (5–11s):** Mostra o que dá errado se fizer do jeito óbvio (*"Só que a água entra pelas frestas..."*, *"O motor sozinho não aguenta o peso..."*, *"O buraco seca..."*).
3. **Princípio Físico #1 + Corte Transversal (11–20s):** Abre o modelo 3D e mostra a peça-chave + setas/pílulas explicando o porquê (inclinação das telhas, contrapeso do elevador, feixe de elétrons, lona impermeável).
4. **Consequência / Novo Problema (20–28s):** Resolver o problema #1 cria o problema #2 (*"Só que agora o telhado pesa 3 toneladas!"*, *"E se acabar a energia?"*, *"O alvo esquenta até derreter!"*, *"A água fica verde e fedida!"*).
5. **Engenharia #2 (28–38s):** Entra a estrutura de suporte ou segurança (tesoura de madeira, freio eletromagnético que trava sem luz, ânodo giratório que esfria, biofiltro + painel solar).
6. **Zoom Micro / Detalhe Genial (38–48s):** Close extremo no segredo que quase ninguém conhece (sobreposição das telhas, governador de velocidade no cabo fino, diferença de absorção entre osso e pele, tela dobrada em L contra raposa).
7. **Teste Extremo / Virada de Clima (48–58s):** Simulação de tempestade, queda de energia, noite gelada ou predador provando que o sistema aguenta.
8. **Fechamento & Recompensa (58–70s):** Câmera aberta mostrando tudo funcionando em harmonia + Feijãozinho seguro/comemorando (*"E é assim que [sistema] funciona sem você nem perceber!"*).

---

## 4. Regras Técnicas da Engine (Zero Z-Fighting & Qualidade 3D)

Ao construir cenas ou props no `motor_v4/engine/`:
- **Logarithmic Depth Buffer ativo** (`logarithmicDepthBuffer: true` no `WebGLRenderer`, câmera com `near >= 0.25`).
- **Nunca coloque duas faces coplanares no mesmo Z:** mantenha separação mínima de `0.03` unidades entre placas/decalques e a parede/chão atrás delas.
- **Use `polygonOffset` obrigatório:**
  - Outlines *inverted-hull* (`BackSide`): `polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2` (empurra contorno para trás).
  - Decalques, rostos, placas e superfícies frontais: `polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2` (puxa para frente).
- **100% determinístico:** nunca use `Math.random()` ou `Date.now()` em `updateAtTime(t)`.
- **Margem segura 9:16:** mantenha personagens e props principais dentro de `x ∈ [-1.15, +1.15]` e callouts no topo (`y: 14%–20%`).
- **Renderização rápida:** sempre usar pipe `mjpeg` (`quality=92`) + reciclagem de aba a cada 700 frames + auditoria visual por folha de contato antes da entrega.
