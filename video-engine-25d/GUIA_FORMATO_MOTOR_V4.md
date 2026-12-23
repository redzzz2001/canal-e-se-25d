# 🎬 Guia Completo — Formato Viral & Como Criar Mais Vídeos no Motor 3D v4

Este guia documenta a **fórmula exata** do vídeo viral (*Fazenda de Patos*), a estrutura do `video.json` e o passo a passo para criar novos episódios no `motor_v4/`.

---

## 1. A Fórmula Viral (Estrutura de 12 Batidas — 55s a 75s)

O segredo de retenção desse formato é **1 cenário vivo em corte transversal 2.5D/3D** que evolui sem cortes secos nem telas pretas, alternando **Problema → Solução de Engenharia → Recompensa Visual**:

| Bloco | Tempo aprox. | Papel na História | Recurso Visual no Motor |
| :--- | :--- | :--- | :--- |
| **1. Gancho (Hook)** | 0–5s | Ação física imediata + promessa curiosa | Boneco cavando/construindo + partículas + título pop no céu (`callout`) |
| **2. Primeiro Problema** | 5–10s | O que dá errado se fizer do jeito ingênuo | Água seca / barro rachado + *gag* visual no subsolo (minhoca de canudinho) |
| **3. Solução #1** | 10–16s | Solução prática que resolve o problema | Lona preta + pedras + jato d'água + check verde (`✓`) |
| **4. Recompensa #1** | 16–22s | A vida/resultado chega na tela | Patos voando do céu + contador (`1 2 3 4`) + rampinha |
| **5. Problema #2 (Caos)** | 22–25s | Consequência engraçada do sucesso | Água fica verde + cara de nojo (`ew`) + callout (`COCÔ x 97`) |
| **6. Solução #2 + Custo** | 25–31s | Engenharia + economia | Biofiltro + bomba submersa + placa `R$ 312` → Painel Solar (`R$ 0`) |
| **7. Camada Extra** | 31–36s | Ecossistema integrado | Tilápias nadando debaixo d'água no corte transversal |
| **8. Infraestrutura** | 36–42s | Aproveitamento de recursos | Abrigo + calha + cisterna `250 L` no subsolo |
| **9. Clímax Noturno #1** | 42–48s | Mudança de atmosfera (Dia → Noite) | Céu estrelado + lua cheia + chocadeira luminosa + bateria solar |
| **10. Ameaça Noturna** | 48–54s | Tensão/perigo + defesa inteligente | Raposa tentando cavar + tela metálica dobrada em L |
| **11. Amanhecer & Ciclo** | 54–65s | Passagem de tempo + autossuficiência | `28 DIAS DEPOIS` + filhotes + milho irrigado + lentilha d'água |
| **12. Grande Final** | 65–70s | Sistema completo rodando + colheita | Tudo ativo junto + Feijãozinho segurando cesta cheia (`OVOS TODO DIA!`) |

---

## 2. Anatomia do `video.json` (Motor v4)

### 2.1 `meta` (Configurações Globais)
```json
"meta": {
  "title": "Título do Episódio",
  "width": 1080,
  "height": 1920,
  "fps": 30,
  "backgroundColor": "#67beff",
  "cameraMode": "perspective",
  "shading": "bean3d",
  "subtitleChunkSize": 3,
  "subtitleStyle": "patos_viral"
}
```
- **`subtitleStyle`**:
  - `"patos_viral"` → fonte arredondada em minúsculas/frase, 3 palavras por bloco, destaque amarelo na palavra falada, posicionada sobre o corte de terra (`bottom: 23.5%`).
  - `"magic_city"` → letras maiúsculas amarelas gigantes (1–2 palavras).
  - `"cutaway"` → branco limpo 1 palavra.

### 2.2 `environment` (Temas Disponíveis)
- `"diy_cutaway_farm_full"` → Diorama completo de 70s (Fazenda de Patos 12 capítulos).
- `"diy_cutaway_farm"` → Versão curta 15s (cavar → secar → lona → patos → biofiltro).
- `"farm_pond"` → Fazenda aberta com lago e patos nadando (para cenas livres com `cast` e `props`).
- `"lighthouse_room"` → Interior do farol à noite com lente Fresnel, alavanca e relógio.
- `"beach_town"` → Praia com calçadão de Copacabana, mar animado e prédios coloridos.
- Legados compatíveis: `"park"`, `"downtown"`, `"day_street"`, `"night_street"`, `"forest"`, `"ocean"`, `"office"`, `"hospital"`, `"underground"`, `"elevator"`, `"bedroom_lab"`.

### 2.3 Personagens Feijãozinho (`assets.characters` + `cast`)
```json
"assets": {
  "characters": {
    "fazendeiro": {
      "type": "bean3d",
      "gender": "male",
      "outfit": "overalls",          // "buttons" | "overalls" | "raincoat" | "captain" | "dress"
      "shirtColor": "#dc4a3a",
      "overallsColor": "#2f62b5",
      "skinColor": "#fff9f0",
      "hairStyle": "short",          // "short" | "long" | "braids" | "curly" | "none"
      "accessory": "straw_hat",      // "straw_hat" | "cap" | "rain_hat" | "captain_hat" | "beanie" | "bow" | "glasses"
      "bootColor": "#eab308",
      "heldProp": { "kit": "shovel", "scale": 0.75 },
      "scale": 1.05
    }
  }
}
```
- **Expressões (`expression`)**: `neutral`, `happy`, `surprised`, `angry`, `sad`, `suspicious`, `smug`, `scared`, `determined`, `wink`, `sick`, `pain`, `dead`.
- **Ações (`action`)**: `idle`, `talk`, `walk`, `dig`, `pull_lever`, `wave`, `point`, `celebrate`, `collapse`.

### 2.4 Props 3D Instanciáveis via JSON (`scene.props`)
Qualquer cena pode adicionar props da biblioteca `kitProps.js` sem programar:
```json
"props": [
  {
    "id": "placa_1",
    "kit": "sign",
    "position": [1.4, 0, -1.2],
    "rotationY": -0.25,
    "scale": 0.95,
    "opts": { "text": "PISCINA", "sub": "NATURAL", "bg": "#fef08a", "fg": "#1d1412" },
    "appearAt": 1.5,
    "anim": "bob"
  }
]
```
**Kits prontos (`kit`):** `tree`, `palm`, `bush`, `flowers`, `grassTufts`, `rock`, `fence`, `farmhouse`, `shed`, `hills`, `cloud`, `duck`, `duckling`, `shovel`, `bucket`, `sign`, `clock`, `lighthouseLamp`, `lever`, `stool`, `mug`, `barrel`, `crate`, `lifebuoy`, `shipWheel`, `umbrella`, `lifeguardTower`, `towel`, `boat`, `lighthouseTower`, `rug`, `building`, `well`, `moon`, `stars`, `coin`, `egg`.

### 2.5 Câmera, Tremores (`shakes`) e Callouts (`tracks`)
```json
"shakes": [
  { "time": 10.15, "duration": 0.25, "intensity": 0.08 }
],
"camera": [
  { "time": 0.0, "pos": [0.0, 2.15, 9.2], "lookAt": [0.0, 0.35, 0.2], "fov": 41, "easing": "easeOutCubic" },
  { "time": 5.5, "pos": [0.0, 1.95, 8.6], "lookAt": [0.0, -0.05, 0.4], "fov": 40, "roll": 0.02, "easing": "easeInOutCubic" }
],
"tracks": [
  { "type": "callout", "time": 2.6, "duration": 2.4, "text": "FAZENDA DE", "subtext": "OVOS DE PATO", "color": "#facc15", "x": 50, "y": 14, "tilt": -3 },
  { "type": "burst",   "time": 10.1, "duration": 1.4, "text": "PLOP!", "color": "#e8452c", "x": 50, "y": 28, "tilt": -6 }
]
```

---

## 3. Como Criar Mais Vídeos (Passo a Passo)

### Opção A — Criar um novo episódio usando os cenários/props já prontos (mais rápido)
1. Copie `motor_v4/rodar_fazenda_patos_completo.py` para `motor_v4/rodar_meu_episodio.py`.
2. Troque `SLUG`, os textos em `dialogue`, os `tracks` (`callout` / `burst`), a `camera` e o `theme` / `props`.
3. Rode no terminal:
   ```powershell
   python motor_v4\rodar_meu_episodio.py
   ```
4. O script gera o áudio Edge-TTS sincronizado palavra por palavra, renderiza com pipe JPEG de alta velocidade (~3 min para 70s) e salva o MP4 pronto em `motor_v4\output\<SLUG>.mp4`.

### Opção B — Criar um novo episódio de Corte Transversal customizado (ex.: Piscina Natural, Aquaponia, Poço Artesiano, Fazenda de Abelhas)
1. **Props novos**: adicione funções em `motor_v4/engine/src/duckFarmProps.js` (ou crie `meuTemaProps.js`) usando `tm(geometria, cor, { t: 0.02 })` do `toonKit.js` — o contorno preto grosso e cel-shading já vêm automáticos!
2. **Coreografia**: crie `motor_v4/engine/src/meuTemaCutaway.js` reaproveitando `buildDiyCutawayFarmTheme` (que já entrega solo em camadas, bacia em U, água, minhoca, céu e Feijãozinho) e controlando a visibilidade/animação dos seus props por `t` (segundos).
3. **Registrar tema**: adicione 3 linhas no `motor_v4/engine/src/sceneBuilder.js` (import + `else if (theme === 'meu_tema')` + chamada no `updateAtTime`).
4. **Renderizar e auditar**:
   ```powershell
   python motor_v4\rodar_meu_episodio.py
   # Gerar folha de contato para auditar frames rapidamente:
   ffmpeg -y -i motor_v4\output\meu_episodio.mp4 -vf "fps=1/3,scale=270:480,tile=5x3" -frames:v 1 audit.png
   ```

---

## 4. Ideias de Próximos Vídeos que Encaixam 100% nessa Fórmula
1. **"Cave um buraco e faça uma PISCINA NATURAL sem cloro"** (bacia + lona + pedras + zona de plantas filtrantes + bomba solar + peixinhos contra mosquito).
2. **"Monte uma AQUAPONIA no quintal: peixes + alface infinita"** (tanque no corte + bomba leva água com cocô de peixe pra cama de argila expandida + raízes filtram + água volta limpa).
3. **"Cave um POÇO ARTESIANO e tenha água grátis em casa"** (camadas de terra → pedra → lençol freático → tubo + filtro de brita + bomba solar + caixa d'água).
4. **"Crie uma FAZENDA DE ABELHAS sem ferrão no quintal"** (caixa de madeira em corte transversal + potes de mel + flores + proteção contra formigas + colheita).
5. **"Construa um BUNKER SUBTERRÂNEO no quintal"** (escavação em corte + concreto + impermeabilização + ventilação + painel solar + horta hidropônica).

---

## 5. Regras de Ouro da Qualidade Visual
- **Sempre 100% determinístico**: nunca use `Math.random()` ou `Date.now()` dentro de `updateAtTime(t)` (use sempre `rng(seed)` do `toonKit.js` na construção).
- **Margem segura 9:16**: mantenha personagens entre `x = -1.05` e `x = +1.05` e callouts no topo (`y: 14%–20%`) para nunca cobrir o rosto nem cortar nas bordas.
- **Legenda sobre o solo**: `bottom: 23.5%` com `subtitleChunkSize: 3` e `subtitleStyle: "patos_viral"` garante leitura limpa sem poluir a ação principal.
- **Render rápido e estável**: use sempre `image2pipe -vcodec mjpeg` com `page.screenshot(type="jpeg", quality=92)` e reciclagem de aba a cada 700 frames.
