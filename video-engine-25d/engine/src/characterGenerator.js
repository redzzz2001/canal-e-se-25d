/**
 * CharacterGenerator:
 * Modular 2D cartoon character renderer (512x768 high-res Canvas) with
 * male & female designs, thick black ink outlines, customizable skins,
 * hairstyles, outfits, accessories, freckles/blush, eyelashes, and expressions.
 */

export const CHARACTER_CATALOG = {
  genders: [
    { id: 'male', label: 'Masculino' },
    { id: 'female', label: 'Feminino' }
  ],
  skins: [
    { id: 'porcelain', label: 'Porcelana', hex: '#ffe0c4' },
    { id: 'light', label: 'Claro', hex: '#f5cba7' },
    { id: 'warm', label: 'Dourado', hex: '#e0ac69' },
    { id: 'caramel', label: 'Caramelo', hex: '#c68642' },
    { id: 'tan', label: 'Bronze', hex: '#a56938' },
    { id: 'brown', label: 'Castanho', hex: '#8d5524' },
    { id: 'deep', label: 'Escuro', hex: '#5c3818' },
    { id: 'mint', label: 'Fantasia', hex: '#95d5b2' }
  ],
  hairStyles: [
    { id: 'short', label: 'Curto' },
    { id: 'spiky', label: 'Espetado' },
    { id: 'side_part', label: 'Franja Lateral' },
    { id: 'mohawk', label: 'Moicano' },
    { id: 'curly', label: 'Cacheado' },
    { id: 'long_wavy', label: 'Longo Ondulado' },
    { id: 'pigtails', label: 'Maria-Chiquinha' },
    { id: 'bun', label: 'Coque Alto' },
    { id: 'bob', label: 'Chanel' },
    { id: 'ponytail', label: 'Rabo de Cavalo' },
    { id: 'bald', label: 'Careca' }
  ],
  hairColors: [
    { id: 'plum', label: 'Roxo Escuro', hex: '#311b47' },
    { id: 'black', label: 'Preto', hex: '#1e1b24' },
    { id: 'brown', label: 'Castanho', hex: '#4a2c1d' },
    { id: 'blonde', label: 'Loiro', hex: '#e9c46a' },
    { id: 'ginger', label: 'Ruivo', hex: '#c8553d' },
    { id: 'blue', label: 'Azul', hex: '#277da1' },
    { id: 'pink', label: 'Rosa', hex: '#e05780' },
    { id: 'gray', label: 'Grisalho', hex: '#9ea7b8' }
  ],
  outfits: [
    { id: 'tank_pocket', label: 'Regata c/ Bolso' },
    { id: 'tshirt', label: 'Camiseta' },
    { id: 'hoodie', label: 'Moletom' },
    { id: 'jacket', label: 'Jaqueta' },
    { id: 'striped', label: 'Listrada' },
    { id: 'overalls', label: 'Jardineira' },
    { id: 'suit', label: 'Terno' },
    { id: 'dress', label: 'Vestido' },
    { id: 'skirt_top', label: 'Blusa + Saia' }
  ],
  outfitColors: [
    { id: 'mustard', label: 'Amarelo', hex: '#f4b324' },
    { id: 'pink', label: 'Rosa', hex: '#ff6b9d' },
    { id: 'lilac', label: 'Lilás', hex: '#a78bfa' },
    { id: 'teal', label: 'Turquesa', hex: '#2ec4b6' },
    { id: 'blue', label: 'Azul', hex: '#3a86ff' },
    { id: 'coral', label: 'Coral', hex: '#ff6b6b' },
    { id: 'green', label: 'Verde', hex: '#43aa8b' },
    { id: 'orange', label: 'Laranja', hex: '#f77f00' },
    { id: 'charcoal', label: 'Grafite', hex: '#343a40' }
  ],
  pantsColors: [
    { id: 'teal_dark', label: 'Petróleo', hex: '#2f6f76' },
    { id: 'navy', label: 'Marinho', hex: '#2b3a67' },
    { id: 'denim', label: 'Jeans', hex: '#457b9d' },
    { id: 'rose', label: 'Vinho/Rosa', hex: '#b5179e' },
    { id: 'charcoal', label: 'Escuro', hex: '#2d3142' },
    { id: 'olive', label: 'Oliva', hex: '#588157' }
  ],
  accessories: [
    { id: 'cap', label: 'Boné' },
    { id: 'bow', label: 'Laço no Cabelo' },
    { id: 'headband', label: 'Tiara' },
    { id: 'earrings', label: 'Brincos' },
    { id: 'beanie', label: 'Gorro' },
    { id: 'glasses', label: 'Óculos' },
    { id: 'sunglasses', label: 'Óculos Escuros' },
    { id: 'headphones', label: 'Headphone' },
    { id: 'bandana', label: 'Bandana' },
    { id: 'crown', label: 'Coroa' },
    { id: 'none', label: 'Nenhum' }
  ],
  accessoryColors: [
    { id: 'teal_cap', label: 'Verde Água', hex: '#4ea89b' },
    { id: 'pink', label: 'Rosa', hex: '#ff5d8f' },
    { id: 'red', label: 'Vermelho', hex: '#e63946' },
    { id: 'yellow', label: 'Amarelo', hex: '#ffd166' },
    { id: 'blue', label: 'Azul', hex: '#118ab2' },
    { id: 'purple', label: 'Roxo', hex: '#7b2cbf' },
    { id: 'dark', label: 'Preto', hex: '#222228' }
  ],
  freckles: [
    { id: 'dots', label: 'Sardas' },
    { id: 'blush', label: 'Bochecha Rosada' },
    { id: 'none', label: 'Limpo' }
  ]
};

export function normalizeCharacterConfig(def = {}, seedIdx = 0) {
  const gender = def.gender || (seedIdx % 2 === 0 ? 'male' : 'female');
  const isFemale = gender === 'female';
  return {
    type: 'cartoon2d',
    gender,
    skin: def.skin || (isFemale ? '#f5cba7' : '#c68642'),
    hairStyle: def.hairStyle || (isFemale ? 'long_wavy' : 'short'),
    hairColor: def.hairColor || (isFemale ? '#4a2c1d' : '#311b47'),
    outfit: def.outfit || (isFemale ? 'dress' : 'tank_pocket'),
    color: def.color || (isFemale ? '#ff6b9d' : '#f4b324'),
    accentColor: def.accentColor || (isFemale ? '#b5179e' : '#2f6f76'),
    accessory: def.accessory ?? (isFemale ? 'bow' : 'cap'),
    accessoryColor: def.accessoryColor || def.hatColor || (isFemale ? '#ffd166' : '#4ea89b'),
    shoeColor: def.shoeColor || (isFemale ? '#d6336c' : '#5e2b5e'),
    freckles: def.freckles ?? (isFemale ? 'blush' : 'dots'),
    scale: def.scale ?? 1.0
  };
}

export function randomizeCharacterConfig(forcedGender = null) {
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const gender = forcedGender || pick(['male', 'female']);
  const isFemale = gender === 'female';

  const femaleHairs = ['long_wavy', 'pigtails', 'bun', 'bob', 'ponytail', 'curly'];
  const maleHairs = ['short', 'spiky', 'side_part', 'curly', 'mohawk', 'bald'];
  const femaleOutfits = ['dress', 'skirt_top', 'overalls', 'hoodie', 'striped', 'tshirt'];
  const maleOutfits = ['tank_pocket', 'tshirt', 'hoodie', 'jacket', 'striped', 'overalls', 'suit'];
  const femaleAccs = ['bow', 'headband', 'earrings', 'glasses', 'crown', 'headphones', 'none'];
  const maleAccs = ['cap', 'beanie', 'glasses', 'sunglasses', 'headphones', 'bandana', 'none'];

  return {
    type: 'cartoon2d',
    gender,
    skin: pick(CHARACTER_CATALOG.skins).hex,
    hairStyle: pick(isFemale ? femaleHairs : maleHairs),
    hairColor: pick(CHARACTER_CATALOG.hairColors).hex,
    outfit: pick(isFemale ? femaleOutfits : maleOutfits),
    color: pick(CHARACTER_CATALOG.outfitColors).hex,
    accentColor: pick(CHARACTER_CATALOG.pantsColors).hex,
    accessory: pick(isFemale ? femaleAccs : maleAccs),
    accessoryColor: pick(CHARACTER_CATALOG.accessoryColors).hex,
    shoeColor: pick(isFemale ? ['#d6336c', '#7b2cbf', '#e63946', '#ff8fab'] : ['#5e2b5e', '#2b3a67', '#343a40', '#f4a261']),
    freckles: pick(CHARACTER_CATALOG.freckles).id,
    scale: 1.0
  };
}

/**
 * Draws a cute thick-outline 2D cartoon character with clear male/female styling.
 */
export function drawCartoon2DCharacter(
  ctx,
  W,
  H,
  cfg,
  { expression = 'neutral', mouthShape = 'closed', isBlinking = false, action = 'idle', poseStep = 0 } = {}
) {
  ctx.clearRect(0, 0, W, H);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const INK = '#16141a';
  const STROKE = 13;
  const cx = W / 2;
  const isFemale = cfg.gender === 'female';

  // --- 0. BACK HAIR LAYER (behind body & head) ---
  _drawBackHair(ctx, cx, cfg.hairStyle, cfg.hairColor, cfg.accessoryColor, INK, STROKE);

  // --- 1. LEGS & SHOES ---
  const legSwing = action === 'walk' ? (poseStep % 2 === 0 ? 18 : -18) : 0;
  const isBareLegs = cfg.outfit === 'dress' || cfg.outfit === 'skirt_top';

  const drawLeg = (hipX, swing, side) => {
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = STROKE;
    ctx.fillStyle = isBareLegs ? cfg.skin : cfg.accentColor;

    ctx.beginPath();
    ctx.moveTo(hipX - 16, 560);
    ctx.lineTo(hipX + 16, 560);
    ctx.lineTo(hipX + 14 + swing * 0.45, 688);
    ctx.lineTo(hipX - 14 + swing * 0.45, 688);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cute white socks for dress/skirt
    if (isBareLegs) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(hipX - 16 + swing * 0.42, 650, 32, 42, 6);
      ctx.fill();
      ctx.stroke();
    }

    // Oval shoe
    const shoeX = hipX + side * 12 + swing * 0.5;
    ctx.fillStyle = cfg.shoeColor;
    ctx.beginPath();
    ctx.ellipse(shoeX, 704, 45, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Specular shine
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(shoeX + side * 6, 697, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawLeg(cx - 46, legSwing, -1);
  drawLeg(cx + 46, -legSwing, 1);

  // --- 2. ARMS ---
  const leftArmY = action === 'talk' ? (poseStep % 2 === 0 ? -18 : 6) : 0;
  const rightArmY = action === 'talk' ? (poseStep % 2 === 0 ? -32 : -6) : 0;

  const drawArm = (side, yOff, isPointing = false) => {
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = STROKE;
    const isLongSleeve = cfg.outfit === 'hoodie' || cfg.outfit === 'jacket' || cfg.outfit === 'suit';
    ctx.fillStyle = isLongSleeve ? cfg.color : cfg.skin;

    if (isPointing) {
      ctx.beginPath();
      ctx.roundRect(cx + 76, 424, 118, 40, 20);
      ctx.fill();
      ctx.stroke();
      if (isLongSleeve) {
        ctx.fillStyle = cfg.skin;
        ctx.beginPath();
        ctx.arc(cx + 186, 444, 21, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else {
      ctx.beginPath();
      ctx.moveTo(cx + side * 72, 412);
      ctx.quadraticCurveTo(cx + side * 134, 462 + yOff, cx + side * 114, 524 + yOff);
      ctx.quadraticCurveTo(cx + side * 92, 538 + yOff, cx + side * 76, 512 + yOff);
      ctx.quadraticCurveTo(cx + side * 82, 474 + yOff, cx + side * 64, 448);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  };

  drawArm(-1, leftArmY, false);
  drawArm(1, rightArmY, action === 'point');

  // --- 3. TORSO / OUTFIT ---
  _drawOutfit(ctx, cx, cfg, INK, STROKE);

  // --- 4. HEAD & EARS ---
  ctx.save();
  const faceSkin =
    expression === 'sick' ? '#b9d89c' :
    expression === 'pain' ? '#f29b8f' :
    expression === 'dead' ? '#c8ced6' :
    cfg.skin;
  ctx.fillStyle = faceSkin;
  ctx.strokeStyle = INK;
  ctx.lineWidth = STROKE;

  // Ears
  ctx.beginPath();
  ctx.ellipse(cx - 134, 274, 23, 29, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx + 134, 274, 23, 29, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Earrings (if selected)
  if (cfg.accessory === 'earrings') {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx - 138, 304, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 138, 304, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = INK;
  }

  // Head ellipse with soft cozy illustrated radial gradient + warm cheek glow
  const headGrad = ctx.createRadialGradient(cx - 32, 210, 22, cx, 255, 162);
  headGrad.addColorStop(0, '#fff5e6');
  headGrad.addColorStop(0.28, faceSkin);
  headGrad.addColorStop(1, faceSkin);
  ctx.fillStyle = headGrad;
  ctx.lineWidth = STROKE;
  ctx.beginPath();
  ctx.ellipse(cx, 250, 134, 146, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle warm rosy cheek glow for cozy illustrated feel
  if (expression !== 'dead' && expression !== 'sick') {
    const blushGradL = ctx.createRadialGradient(cx - 72, 290, 4, cx - 72, 290, 34);
    blushGradL.addColorStop(0, 'rgba(255, 120, 130, 0.36)');
    blushGradL.addColorStop(1, 'rgba(255, 120, 130, 0)');
    ctx.fillStyle = blushGradL;
    ctx.beginPath(); ctx.arc(cx - 72, 290, 34, 0, Math.PI * 2); ctx.fill();

    const blushGradR = ctx.createRadialGradient(cx + 72, 290, 4, cx + 72, 290, 34);
    blushGradR.addColorStop(0, 'rgba(255, 120, 130, 0.36)');
    blushGradR.addColorStop(1, 'rgba(255, 120, 130, 0)');
    ctx.fillStyle = blushGradR;
    ctx.beginPath(); ctx.arc(cx + 72, 290, 34, 0, Math.PI * 2); ctx.fill();
  }

  ctx.beginPath();
  ctx.ellipse(cx, 250, 134, 146, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // --- 5. FRONT HAIR ---
  _drawFrontHair(ctx, cx, cfg.hairStyle, cfg.hairColor, INK, STROKE);

  // --- 6. FRECKLES / BLUSH ---
  if (cfg.freckles === 'dots') {
    ctx.save();
    ctx.fillStyle = '#3d1f0d';
    for (const [fx, fy] of [
      [cx - 88, 286], [cx - 72, 290], [cx - 58, 286],
      [cx + 58, 286], [cx + 72, 290], [cx + 88, 286]
    ]) {
      ctx.beginPath();
      ctx.arc(fx, fy, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (cfg.freckles === 'blush' || isFemale) {
    ctx.save();
    ctx.fillStyle = isFemale ? 'rgba(255, 105, 145, 0.42)' : 'rgba(255, 107, 129, 0.32)';
    ctx.beginPath();
    ctx.ellipse(cx - 74, 288, 24, 12, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 74, 288, 24, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // --- 7. EYES, EYELASHES (for female!), EYEBROWS & NOSE ---
  const eyeY = 252;
  const leftEyeX = cx - 44;
  const rightEyeX = cx + 44;

  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 9;

  if (expression === 'dead') {
    // Classic cartoon X X eyes
    ctx.lineWidth = 11;
    for (const ex of [leftEyeX, rightEyeX]) {
      ctx.beginPath();
      ctx.moveTo(ex - 20, eyeY - 20);
      ctx.lineTo(ex + 20, eyeY + 20);
      ctx.moveTo(ex + 20, eyeY - 20);
      ctx.lineTo(ex - 20, eyeY + 20);
      ctx.stroke();
    }
  } else if (expression === 'pain') {
    // Squeezed > < eyes
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(leftEyeX - 20, eyeY - 16);
    ctx.lineTo(leftEyeX + 16, eyeY);
    ctx.lineTo(leftEyeX - 20, eyeY + 16);
    ctx.moveTo(rightEyeX + 20, eyeY - 16);
    ctx.lineTo(rightEyeX - 16, eyeY);
    ctx.lineTo(rightEyeX + 20, eyeY + 16);
    ctx.stroke();
  } else if (expression === 'sick') {
    // Dizzy spiral eyes + dark under-eye bags
    ctx.lineWidth = 7;
    for (const ex of [leftEyeX, rightEyeX]) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex, eyeY, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      for (let a = 0; a < Math.PI * 4.5; a += 0.35) {
        const r = a * 1.45;
        const px = ex + Math.cos(a) * r;
        const py = eyeY + Math.sin(a) * r;
        if (a === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Tired bags under eyes
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(65, 92, 55, 0.75)';
      ctx.beginPath();
      ctx.arc(ex, eyeY + 16, 22, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 7;
    }
  } else if (isBlinking) {
    for (const ex of [leftEyeX, rightEyeX]) {
      ctx.beginPath();
      ctx.moveTo(ex - 20, eyeY);
      ctx.quadraticCurveTo(ex, eyeY + 14, ex + 20, eyeY);
      ctx.stroke();
    }
  } else if (expression === 'happy') {
    for (const ex of [leftEyeX, rightEyeX]) {
      ctx.beginPath();
      ctx.moveTo(ex - 20, eyeY + 8);
      ctx.quadraticCurveTo(ex, eyeY - 18, ex + 20, eyeY + 8);
      ctx.stroke();
    }
  } else {
    const rx = expression === 'surprised' ? 24 : 21;
    const ry = expression === 'surprised' ? 30 : 27;

    // Cute thick feminine eyelashes on outer corners
    if (isFemale) {
      ctx.lineWidth = 8;
      // Left eye outer lashes
      ctx.beginPath();
      ctx.moveTo(leftEyeX - rx + 2, eyeY - 10);
      ctx.lineTo(leftEyeX - rx - 16, eyeY - 22);
      ctx.moveTo(leftEyeX - rx + 1, eyeY);
      ctx.lineTo(leftEyeX - rx - 16, eyeY - 6);
      // Right eye outer lashes
      ctx.moveTo(rightEyeX + rx - 2, eyeY - 10);
      ctx.lineTo(rightEyeX + rx + 16, eyeY - 22);
      ctx.moveTo(rightEyeX + rx - 1, eyeY);
      ctx.lineTo(rightEyeX + rx + 16, eyeY - 6);
      ctx.stroke();
    }

    ctx.lineWidth = 9;
    for (const ex of [leftEyeX, rightEyeX]) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.ellipse(ex + 3, eyeY + 2, 11, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex + 7, eyeY - 6, 4.8, 0, Math.PI * 2);
      ctx.fill();
      if (isFemale) {
        ctx.beginPath();
        ctx.arc(ex - 2, eyeY + 7, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Eyebrows
  ctx.lineWidth = isFemale ? 7 : 9;
  if (expression === 'angry' || expression === 'pain') {
    ctx.beginPath();
    ctx.moveTo(leftEyeX - 24, eyeY - 42);
    ctx.lineTo(leftEyeX + 18, eyeY - 26);
    ctx.moveTo(rightEyeX + 24, eyeY - 42);
    ctx.lineTo(rightEyeX - 18, eyeY - 26);
    ctx.stroke();
  } else if (expression === 'sad' || expression === 'sick') {
    ctx.beginPath();
    ctx.moveTo(leftEyeX - 24, eyeY - 26);
    ctx.lineTo(leftEyeX + 18, eyeY - 42);
    ctx.moveTo(rightEyeX + 24, eyeY - 26);
    ctx.lineTo(rightEyeX - 18, eyeY - 42);
    ctx.stroke();
  } else if (expression === 'surprised') {
    for (const ex of [leftEyeX, rightEyeX]) {
      ctx.beginPath();
      ctx.arc(ex, eyeY - 34, 20, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
  } else if (isFemale && expression !== 'dead') {
    for (const ex of [leftEyeX, rightEyeX]) {
      ctx.beginPath();
      ctx.moveTo(ex - 16, eyeY - 36);
      ctx.quadraticCurveTo(ex, eyeY - 44, ex + 16, eyeY - 36);
      ctx.stroke();
    }
  }

  // Sweat drop for sick / pain states
  if (expression === 'sick' || expression === 'pain') {
    ctx.save();
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6;
    const sx = cx + 92;
    const sy = 192;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 22);
    ctx.quadraticCurveTo(sx + 16, sy + 4, sx, sy + 16);
    ctx.quadraticCurveTo(sx - 16, sy + 4, sx, sy - 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Cute curved cartoon nose
  ctx.lineWidth = 7.5;
  ctx.beginPath();
  ctx.moveTo(cx - 2, 268);
  ctx.quadraticCurveTo(cx - 10, 292, cx + 9, 288);
  ctx.stroke();
  ctx.restore();

  // --- 8. MOUTH (Driven by expression & optional lip-sync) ---
  const mouthY = 330;
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 9;

  if (expression === 'dead') {
    // Dead flat mouth with tongue sticking out
    ctx.beginPath();
    ctx.moveTo(cx - 26, mouthY + 2);
    ctx.lineTo(cx + 26, mouthY + 2);
    ctx.stroke();
    ctx.fillStyle = '#f2849e';
    ctx.beginPath();
    ctx.moveTo(cx + 2, mouthY + 2);
    ctx.quadraticCurveTo(cx + 24, mouthY + 34, cx + 6, mouthY + 36);
    ctx.quadraticCurveTo(cx - 8, mouthY + 34, cx - 2, mouthY + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (expression === 'pain' && mouthShape === 'closed') {
    // Clenched teeth grimace
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(cx - 30, mouthY - 10, 60, 22, 8);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 5;
    for (const tx of [cx - 12, cx, cx + 12]) {
      ctx.beginPath();
      ctx.moveTo(tx, mouthY - 10);
      ctx.lineTo(tx, mouthY + 12);
      ctx.stroke();
    }
  } else if (expression === 'sick' && mouthShape === 'closed') {
    // Wavy nauseous mouth
    ctx.beginPath();
    ctx.moveTo(cx - 26, mouthY + 4);
    ctx.quadraticCurveTo(cx - 12, mouthY - 12, cx, mouthY + 4);
    ctx.quadraticCurveTo(cx + 12, mouthY + 18, cx + 26, mouthY + 2);
    ctx.stroke();
  } else if (mouthShape === 'O' || (mouthShape === 'closed' && expression === 'surprised')) {
    ctx.fillStyle = '#6b1d33';
    ctx.beginPath();
    ctx.ellipse(cx, mouthY, 19, 21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f2849e';
    ctx.beginPath();
    ctx.ellipse(cx, mouthY + 10, 10, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (mouthShape === 'A') {
    ctx.fillStyle = '#6b1d33';
    ctx.beginPath();
    ctx.moveTo(cx - 28, mouthY - 10);
    ctx.lineTo(cx + 28, mouthY - 10);
    ctx.quadraticCurveTo(cx + 24, mouthY + 24, cx, mouthY + 24);
    ctx.quadraticCurveTo(cx - 24, mouthY + 24, cx - 28, mouthY - 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f2849e';
    ctx.beginPath();
    ctx.ellipse(cx, mouthY + 14, 14, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (mouthShape === 'smile' || expression === 'happy') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx - 30, mouthY - 5);
    ctx.quadraticCurveTo(cx, mouthY + 24, cx + 30, mouthY - 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (expression === 'sad') {
    ctx.beginPath();
    ctx.moveTo(cx - 22, mouthY + 10);
    ctx.quadraticCurveTo(cx, mouthY - 10, cx + 22, mouthY + 10);
    ctx.stroke();
  } else if (expression === 'angry') {
    ctx.beginPath();
    ctx.moveTo(cx - 22, mouthY + 6);
    ctx.lineTo(cx + 22, mouthY - 2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(cx - 18, mouthY);
    ctx.quadraticCurveTo(cx, mouthY + 10, cx + 18, mouthY);
    ctx.stroke();
  }
  ctx.restore();

  // --- 9. ACCESSORIES ---
  _drawAccessory(ctx, cx, eyeY, cfg.accessory, cfg.accessoryColor, INK, STROKE);
}

function _drawOutfit(ctx, cx, cfg, INK, STROKE) {
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = STROKE;

  if (cfg.outfit === 'dress') {
    // Flared A-line dress
    ctx.fillStyle = cfg.color;
    ctx.beginPath();
    ctx.moveTo(cx - 68, 386);
    ctx.quadraticCurveTo(cx, 376, cx + 68, 386);
    ctx.lineTo(cx + 122, 588);
    ctx.quadraticCurveTo(cx, 616, cx - 122, 588);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cute white Peter-Pan collar
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.ellipse(cx - 26, 398, 28, 16, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx + 26, 398, 28, 16, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Waist ribbon belt
    ctx.fillStyle = cfg.accentColor;
    ctx.beginPath();
    ctx.roundRect(cx - 86, 482, 172, 24, 8);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (cfg.outfit === 'skirt_top') {
    // Fitted top
    ctx.fillStyle = cfg.color;
    ctx.beginPath();
    ctx.roundRect(cx - 72, 384, 144, 114, 24);
    ctx.fill();
    ctx.stroke();

    // Flared skirt
    ctx.fillStyle = cfg.accentColor;
    ctx.beginPath();
    ctx.moveTo(cx - 74, 490);
    ctx.lineTo(cx + 74, 490);
    ctx.lineTo(cx + 114, 588);
    ctx.quadraticCurveTo(cx, 608, cx - 114, 588);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pleat lines
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(cx - 32, 496);
    ctx.lineTo(cx - 46, 586);
    ctx.moveTo(cx + 32, 496);
    ctx.lineTo(cx + 46, 586);
    ctx.stroke();

    // Neckline
    ctx.fillStyle = cfg.skin;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, 386, 32, 0, Math.PI);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Standard trapezoid torso
  ctx.fillStyle = cfg.color;
  ctx.beginPath();
  ctx.moveTo(cx - 74, 386);
  ctx.quadraticCurveTo(cx, 376, cx + 74, 386);
  ctx.lineTo(cx + 96, 558);
  ctx.quadraticCurveTo(cx, 578, cx - 96, 558);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (cfg.outfit === 'tank_pocket') {
    ctx.strokeStyle = cfg.accessoryColor || '#64c5b8';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, 396, 44, 0.25, Math.PI - 0.25);
    ctx.stroke();

    ctx.fillStyle = cfg.accessoryColor || '#4ea89b';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(cx + 22, 466, 36, 38, [4, 4, 14, 14]);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = cfg.skin;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, 386, 36, 0, Math.PI);
    ctx.fill();
    ctx.stroke();
  } else if (cfg.outfit === 'tshirt') {
    ctx.fillStyle = cfg.skin;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, 384, 34, 0, Math.PI);
    ctx.fill();
    ctx.stroke();
  } else if (cfg.outfit === 'striped') {
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    for (let sy = 415; sy < 565; sy += 42) {
      ctx.fillRect(cx - 110, sy, 220, 18);
    }
    ctx.restore();
    ctx.strokeStyle = INK;
    ctx.lineWidth = STROKE;
    ctx.stroke();
  } else if (cfg.outfit === 'hoodie') {
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(cx - 52, 494, 104, 52, 16);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(cx - 18, 392);
    ctx.lineTo(cx - 20, 448);
    ctx.moveTo(cx + 18, 392);
    ctx.lineTo(cx + 20, 448);
    ctx.stroke();
  } else if (cfg.outfit === 'jacket') {
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.rect(cx - 26, 386, 52, 178);
    ctx.fill();
    ctx.stroke();
  } else if (cfg.outfit === 'overalls') {
    ctx.fillStyle = cfg.accentColor;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.roundRect(cx - 72, 456, 144, 106, 16);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(cx - 54, 386, 22, 76);
    ctx.strokeRect(cx - 54, 386, 22, 76);
    ctx.fillRect(cx + 32, 386, 22, 76);
    ctx.strokeRect(cx + 32, 386, 22, 76);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(cx - 43, 468, 7, 0, Math.PI * 2);
    ctx.arc(cx + 43, 468, 7, 0, Math.PI * 2);
    ctx.fill();
  } else if (cfg.outfit === 'suit') {
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(cx - 34, 384);
    ctx.lineTo(cx + 34, 384);
    ctx.lineTo(cx, 462);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e63946';
    ctx.beginPath();
    ctx.moveTo(cx - 10, 392);
    ctx.lineTo(cx + 10, 392);
    ctx.lineTo(cx + 14, 480);
    ctx.lineTo(cx, 502);
    ctx.lineTo(cx - 14, 480);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function _drawBackHair(ctx, cx, style, color, tieColor, INK, STROKE) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = STROKE;

  if (style === 'long_wavy') {
    ctx.beginPath();
    ctx.moveTo(cx - 142, 220);
    ctx.bezierCurveTo(cx - 178, 340, cx - 155, 455, cx - 122, 485);
    ctx.quadraticCurveTo(cx, 520, cx + 122, 485);
    ctx.bezierCurveTo(cx + 155, 455, cx + 178, 340, cx + 142, 220);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (style === 'pigtails') {
    for (const side of [-1, 1]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(cx + side * 158, 250, 48, 86, side * -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Hair tie
      ctx.fillStyle = tieColor || '#ff5d8f';
      ctx.beginPath();
      ctx.arc(cx + side * 134, 194, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (style === 'bun') {
    ctx.beginPath();
    ctx.arc(cx, 78, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (style === 'ponytail') {
    ctx.beginPath();
    ctx.ellipse(cx - 134, 270, 44, 92, 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (style === 'bob') {
    ctx.beginPath();
    ctx.roundRect(cx - 148, 175, 296, 198, 72);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function _drawFrontHair(ctx, cx, style, color, INK, STROKE) {
  if (style === 'bald') return;
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = STROKE;

  if (style === 'long_wavy' || style === 'pigtails' || style === 'bun' || style === 'bob' || style === 'ponytail') {
    // Soft feminine side-swept bangs
    ctx.beginPath();
    ctx.arc(cx, 212, 136, Math.PI * 1.0, Math.PI * 2.0);
    ctx.quadraticCurveTo(cx + 88, 222, cx + 22, 182);
    ctx.quadraticCurveTo(cx - 56, 224, cx - 136, 212);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (style === 'short') {
    ctx.beginPath();
    ctx.arc(cx, 212, 134, Math.PI * 1.02, Math.PI * 1.98);
    ctx.quadraticCurveTo(cx + 80, 178, cx + 30, 198);
    ctx.quadraticCurveTo(cx - 20, 170, cx - 64, 202);
    ctx.quadraticCurveTo(cx - 104, 188, cx - 134, 212);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (style === 'spiky') {
    ctx.beginPath();
    ctx.moveTo(cx - 132, 224);
    ctx.quadraticCurveTo(cx - 140, 128, cx - 72, 114);
    ctx.lineTo(cx - 46, 68);
    ctx.lineTo(cx - 6, 102);
    ctx.lineTo(cx + 34, 62);
    ctx.lineTo(cx + 66, 108);
    ctx.lineTo(cx + 114, 96);
    ctx.quadraticCurveTo(cx + 144, 148, cx + 132, 224);
    ctx.quadraticCurveTo(cx + 52, 170, cx, 184);
    ctx.quadraticCurveTo(cx - 64, 168, cx - 132, 224);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (style === 'curly') {
    const puffs = [
      [cx - 102, 164, 46], [cx - 56, 124, 52], [cx, 112, 56],
      [cx + 58, 124, 52], [cx + 102, 164, 46], [cx - 122, 212, 34], [cx + 122, 212, 34]
    ];
    for (const [px, py, r] of puffs) {
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (style === 'side_part') {
    ctx.beginPath();
    ctx.arc(cx, 210, 134, Math.PI * 1.02, Math.PI * 1.98);
    ctx.quadraticCurveTo(cx + 70, 228, cx - 44, 182);
    ctx.quadraticCurveTo(cx - 98, 188, cx - 134, 210);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (style === 'mohawk') {
    ctx.beginPath();
    ctx.moveTo(cx - 34, 152);
    ctx.lineTo(cx - 26, 62);
    ctx.lineTo(cx, 82);
    ctx.lineTo(cx + 26, 56);
    ctx.lineTo(cx + 34, 152);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function _drawAccessory(ctx, cx, eyeY, accessory, color, INK, STROKE) {
  if (!accessory || accessory === 'none' || accessory === 'earrings') return;
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = STROKE;

  if (accessory === 'cap') {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx - 4, 188, 134, Math.PI * 1.02, Math.PI * 1.96);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx - 6, 56, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.42)';
    ctx.beginPath();
    ctx.ellipse(cx - 56, 118, 34, 11, -0.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx - 28, 174);
    ctx.quadraticCurveTo(cx + 132, 152, cx + 178, 188);
    ctx.quadraticCurveTo(cx + 104, 208, cx - 28, 192);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (accessory === 'bow') {
    // Big cute ribbon bow on upper side of head
    const bx = cx + 62;
    const by = 114;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(bx - 34, by, 34, 22, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(bx + 34, by + 6, 34, 22, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bx, by + 2, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (accessory === 'headband') {
    ctx.strokeStyle = color;
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.arc(cx, 222, 136, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(cx, 222, 146, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
  } else if (accessory === 'beanie') {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, 186, 136, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(cx - 140, 156, 280, 42, 18);
    ctx.fill();
    ctx.stroke();
  } else if (accessory === 'glasses' || accessory === 'sunglasses') {
    const isSun = accessory === 'sunglasses';
    ctx.fillStyle = isSun ? '#1b1d24' : 'rgba(255,255,255,0.22)';
    ctx.strokeStyle = isSun ? INK : color;
    ctx.lineWidth = 10;
    for (const ex of [cx - 48, cx + 48]) {
      ctx.beginPath();
      ctx.arc(ex, eyeY, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(cx - 14, eyeY);
    ctx.lineTo(cx + 14, eyeY);
    ctx.stroke();
  } else if (accessory === 'headphones') {
    ctx.strokeStyle = color;
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(cx, 240, 148, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 10;
    ctx.fillStyle = color;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.roundRect(cx + side * 136 - 20, 232, 40, 82, 18);
      ctx.fill();
      ctx.stroke();
    }
  } else if (accessory === 'bandana') {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(cx - 134, 154, 268, 38, 12);
    ctx.fill();
    ctx.stroke();
  } else if (accessory === 'crown') {
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(cx - 64, 132);
    ctx.lineTo(cx - 72, 62);
    ctx.lineTo(cx - 24, 96);
    ctx.lineTo(cx, 48);
    ctx.lineTo(cx + 24, 96);
    ctx.lineTo(cx + 72, 62);
    ctx.lineTo(cx + 64, 132);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}
