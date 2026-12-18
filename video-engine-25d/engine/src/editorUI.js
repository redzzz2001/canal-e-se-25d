import { CHARACTER_CATALOG, randomizeCharacterConfig } from './characterGenerator.js';

/**
 * EditorUI: manages all controls outside the canvas:
 * - Project selector & JSON reload
 * - Character Generator 2D (skin, hair, outfits, accessories, freckles, randomizer, Copy JSON)
 * - Play/Pause, Reset, Mute, Scrubber, Aspect ratio switcher (9:16 / 16:9)
 * - Free Camera (OrbitControls) toggle & Copy Camera Keyframe JSON
 * - Drag & Drop Quick Asset Import (.glb/.gltf/.png/.jpg/.webp) + JSON snippet
 * - Fast in-browser WebM preview recording (captureStream + MediaRecorder)
 */
export class EditorUI {
  constructor(controller) {
    this.controller = controller;
    this.lastAssetJson = '';
    this.toastTimer = null;

    this.els = {
      projectInput: document.getElementById('project-input'),
      btnReload: document.getElementById('btn-reload'),
      btnImportJson: document.getElementById('btn-import-json'),
      jsonFileInput: document.getElementById('json-file-input'),
      aspectSelect: document.getElementById('aspect-select'),
      btnExportWebm: document.getElementById('btn-export-webm'),
      btnPlay: document.getElementById('btn-play'),
      btnReset: document.getElementById('btn-reset'),
      btnMute: document.getElementById('btn-mute'),
      scrubber: document.getElementById('timeline-scrubber'),
      timeDisplay: document.getElementById('time-display'),
      fpsBadge: document.getElementById('fps-badge'),
      toggleFreeCam: document.getElementById('toggle-freecam'),
      cameraReadout: document.getElementById('camera-readout'),
      btnCopyCamera: document.getElementById('btn-copy-camera'),
      dropzone: document.getElementById('dropzone'),
      fileInput: document.getElementById('file-input'),
      dropTextureMode: document.getElementById('drop-texture-mode'),
      dropJsonOutput: document.getElementById('drop-json-output'),
      btnCopyAssetJson: document.getElementById('btn-copy-asset-json'),
      sceneStatus: document.getElementById('scene-status'),
      toast: document.getElementById('toast'),
      // Character Generator controls
      genTarget: document.getElementById('gen-target'),
      genGender: document.getElementById('gen-gender'),
      genSkin: document.getElementById('gen-skin'),
      genFreckles: document.getElementById('gen-freckles'),
      genHairStyle: document.getElementById('gen-hair-style'),
      genHairColor: document.getElementById('gen-hair-color'),
      genOutfit: document.getElementById('gen-outfit'),
      genOutfitColor: document.getElementById('gen-outfit-color'),
      genPantsColor: document.getElementById('gen-pants-color'),
      genAccessory: document.getElementById('gen-accessory'),
      genAccessoryColor: document.getElementById('gen-accessory-color'),
      btnGenRandom: document.getElementById('btn-gen-random'),
      btnGenCopy: document.getElementById('btn-gen-copy')
    };

    this._populateGeneratorOptions();
    this._bindEvents();
  }

  _populateGeneratorOptions() {
    const fill = (selectEl, items, valueKey = 'id') => {
      if (!selectEl) return;
      selectEl.innerHTML = items
        .map((it) => `<option value="${it[valueKey]}">${it.label}</option>`)
        .join('');
    };
    fill(this.els.genGender, CHARACTER_CATALOG.genders, 'id');
    fill(this.els.genSkin, CHARACTER_CATALOG.skins, 'hex');
    fill(this.els.genFreckles, CHARACTER_CATALOG.freckles, 'id');
    fill(this.els.genHairStyle, CHARACTER_CATALOG.hairStyles, 'id');
    fill(this.els.genHairColor, CHARACTER_CATALOG.hairColors, 'hex');
    fill(this.els.genOutfit, CHARACTER_CATALOG.outfits, 'id');
    fill(this.els.genOutfitColor, CHARACTER_CATALOG.outfitColors, 'hex');
    fill(this.els.genPantsColor, CHARACTER_CATALOG.pantsColors, 'hex');
    fill(this.els.genAccessory, CHARACTER_CATALOG.accessories, 'id');
    fill(this.els.genAccessoryColor, CHARACTER_CATALOG.accessoryColors, 'hex');
  }

  _bindEvents() {
    this.els.btnReload.addEventListener('click', () => {
      const name = this.els.projectInput.value.trim() || 'demo';
      this.controller.loadProject(name);
    });

    this.els.btnImportJson?.addEventListener('click', () => {
      this.els.jsonFileInput?.click();
    });

    this.els.jsonFileInput?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) this._handleJsonFile(file);
      e.target.value = '';
    });

    this.els.projectInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const name = this.els.projectInput.value.trim() || 'demo';
        this.controller.loadProject(name);
      }
    });

    this.els.aspectSelect.addEventListener('change', (e) => {
      this.controller.setAspectPreset(e.target.value);
    });

    this.els.btnPlay.addEventListener('click', () => {
      this.controller.togglePlay();
    });

    this.els.btnReset.addEventListener('click', () => {
      this.controller.setPlaying(false);
      this.controller.seek(0);
    });

    this.els.btnMute?.addEventListener('click', () => {
      const muted = this.controller.toggleMute();
      this.els.btnMute.textContent = muted ? 'Som: OFF' : 'Som: ON';
    });

    this.els.scrubber.addEventListener('input', (e) => {
      this.controller.setPlaying(false);
      this.controller.seek(parseFloat(e.target.value));
    });

    // Free Camera Mode
    this.els.toggleFreeCam.addEventListener('change', (e) => {
      this.controller.setFreeCam(e.target.checked);
    });

    this.els.btnCopyCamera.addEventListener('click', async () => {
      const kf = this.controller.getCameraKeyframe();
      const text = JSON.stringify(kf);
      await this._copyText(text);
      this.showToast('Keyframe de câmera copiado para a área de transferência');
    });

    // Drag & Drop Quick Import
    const dz = this.els.dropzone;
    dz.addEventListener('click', () => this.els.fileInput.click());
    dz.addEventListener('dragover', (e) => {
      e.preventDefault();
      dz.classList.add('dragover');
    });
    dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
    dz.addEventListener('drop', (e) => {
      e.preventDefault();
      dz.classList.remove('dragover');
      const file = e.dataTransfer?.files?.[0];
      if (file) this._handleDroppedFile(file);
    });
    this.els.fileInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) this._handleDroppedFile(file);
      e.target.value = '';
    });

    this.els.btnCopyAssetJson.addEventListener('click', async () => {
      if (!this.lastAssetJson) {
        this.showToast('Arraste um arquivo primeiro para gerar o JSON');
        return;
      }
      await this._copyText(this.lastAssetJson);
      this.showToast('Trecho JSON do asset copiado');
    });

    // Fast WebM Preview Export
    this.els.btnExportWebm.addEventListener('click', () => {
      this.controller.exportWebMPreview();
    });

    // Spacebar Play/Pause shortcut
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space' && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault();
        this.controller.togglePlay();
      }
    });

    // Character Generator bindings
    const applyFromUI = () => {
      const charId = this.els.genTarget?.value;
      if (!charId) return;
      this.controller.updateCharacterGenerator(charId, {
        gender: this.els.genGender.value,
        skin: this.els.genSkin.value,
        freckles: this.els.genFreckles.value,
        hairStyle: this.els.genHairStyle.value,
        hairColor: this.els.genHairColor.value,
        outfit: this.els.genOutfit.value,
        color: this.els.genOutfitColor.value,
        accentColor: this.els.genPantsColor.value,
        accessory: this.els.genAccessory.value,
        accessoryColor: this.els.genAccessoryColor.value
      });
    };

    this.els.genTarget?.addEventListener('change', () => {
      this._syncGeneratorFromTarget(this.els.genTarget.value);
    });

    for (const el of [
      this.els.genGender,
      this.els.genSkin,
      this.els.genFreckles,
      this.els.genHairStyle,
      this.els.genHairColor,
      this.els.genOutfit,
      this.els.genOutfitColor,
      this.els.genPantsColor,
      this.els.genAccessory,
      this.els.genAccessoryColor
    ]) {
      el?.addEventListener('change', applyFromUI);
    }

    this.els.btnGenRandom?.addEventListener('click', () => {
      const charId = this.els.genTarget?.value;
      if (!charId) return;
      const gender = this.els.genGender?.value || null;
      const rnd = randomizeCharacterConfig(gender);
      this.controller.updateCharacterGenerator(charId, rnd);
      this._syncGeneratorFromTarget(charId);
      this.showToast(`Personagem "${charId}" sorteado (${gender || rnd.gender})`);
    });

    this.els.btnGenCopy?.addEventListener('click', async () => {
      const charId = this.els.genTarget?.value;
      const cfg = charId ? this.controller.getCharacterGeneratorConfig(charId) : null;
      if (!cfg) return;
      const snippet = JSON.stringify({ [charId]: cfg }, null, 2);
      this.lastAssetJson = snippet;
      this.els.dropJsonOutput.textContent = snippet;
      await this._copyText(snippet);
      this.showToast(`JSON de "${charId}" copiado para a área de transferência`);
    });
  }

  setGeneratorCast(castList) {
    if (!this.els.genTarget) return;
    this.els.genTarget.innerHTML = castList
      .map((c) => `<option value="${c.id}">${c.name || c.id} (${c.id})</option>`)
      .join('');
    if (castList.length > 0) {
      this._syncGeneratorFromTarget(castList[0].id);
    }
  }

  setAspectValue(preset) {
    if (this.els.aspectSelect) {
      this.els.aspectSelect.value = preset;
    }
  }

  _syncGeneratorFromTarget(charId) {
    const cfg = this.controller.getCharacterGeneratorConfig(charId);
    if (!cfg) return;
    const setVal = (el, val) => {
      if (!el || val === undefined) return;
      if (!Array.from(el.options).some((o) => o.value === val)) {
        const opt = document.createElement('option');
        opt.value = val;
        opt.textContent = val;
        el.appendChild(opt);
      }
      el.value = val;
    };
    setVal(this.els.genGender, cfg.gender || 'male');
    setVal(this.els.genSkin, cfg.skin);
    setVal(this.els.genFreckles, cfg.freckles);
    setVal(this.els.genHairStyle, cfg.hairStyle);
    setVal(this.els.genHairColor, cfg.hairColor);
    setVal(this.els.genOutfit, cfg.outfit);
    setVal(this.els.genOutfitColor, cfg.color);
    setVal(this.els.genPantsColor, cfg.accentColor);
    setVal(this.els.genAccessory, cfg.accessory);
    setVal(this.els.genAccessoryColor, cfg.accessoryColor);
  }

  async _handleJsonFile(file) {
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw);

      if (Array.isArray(parsed.scenes)) {
        const label = file.name.replace(/\.json$/i, '');
        await this.controller.loadProjectFromObject(parsed, label);
        this.els.projectInput.value = label;
        this.showToast(`Projeto "${file.name}" importado com sucesso`);
      } else {
        // Treat as character config snippet
        const charId = this.els.genTarget?.value;
        const payload = parsed.type ? parsed : Object.values(parsed)[0];
        if (charId && payload && typeof payload === 'object') {
          this.controller.updateCharacterGenerator(charId, payload);
          this._syncGeneratorFromTarget(charId);
          this.showToast(`Visual de "${file.name}" aplicado em ${charId}`);
        } else {
          this.showToast('JSON inválido: espere um video.json com "scenes" ou um personagem');
        }
      }
    } catch (err) {
      this.showToast(`Erro ao ler JSON: ${err.message}`);
    }
  }

  async _handleDroppedFile(file) {
    const ext = file.name.split('.').pop().toLowerCase();
    if (ext === 'json') {
      await this._handleJsonFile(file);
      return;
    }
    const cleanId = file.name
      .replace(/\.[^/.]+$/, '')
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_');
    const blobUrl = URL.createObjectURL(file);

    if (ext === 'glb' || ext === 'gltf') {
      await this.controller.importDroppedGLB(blobUrl, cleanId);
      const snippet = {
        assets_characters: {
          [cleanId]: {
            type: 'glb',
            path: `/assets/characters/${file.name}`,
            scale: 1.0
          }
        },
        cast_entry: {
          id: cleanId,
          assetId: cleanId,
          position: [0, 0, 1.2],
          rotationY: 0
        }
      };
      this.lastAssetJson = JSON.stringify(snippet, null, 2);
      this.els.dropJsonOutput.textContent = this.lastAssetJson;
      this.showToast(`Modelo ${file.name} carregado na cena`);
    } else if (['png', 'jpg', 'jpeg', 'webp'].includes(ext)) {
      const mode = this.els.dropTextureMode.value;
      if (mode === 'sprite2d') {
        await this.controller.importDroppedSprite2D(blobUrl, cleanId);
        const snippet = {
          assets_characters: {
            [cleanId]: {
              type: 'sprite2d',
              scale: 1.0,
              sprites: {
                idle: `/assets/characters/${file.name}`,
                happy: `/assets/characters/${file.name}`,
                surprised: `/assets/characters/${file.name}`,
                talk: `/assets/characters/${file.name}`
              }
            }
          },
          cast_entry: {
            id: cleanId,
            assetId: cleanId,
            position: [0, 0, 1.2]
          }
        };
        this.lastAssetJson = JSON.stringify(snippet, null, 2);
        this.els.dropJsonOutput.textContent = this.lastAssetJson;
        this.showToast(`Personagem 2D ${file.name} carregado na cena`);
      } else {
        await this.controller.importDroppedTexture(blobUrl, mode);
        const snippet =
          mode === 'floor'
            ? {
                assets_textures: {
                  [cleanId]: { path: `/assets/textures/${file.name}`, repeat: [8, 8] }
                },
                environment_floorTexture: cleanId
              }
            : {
                assets_textures: {
                  [cleanId]: { path: `/assets/textures/${file.name}` }
                },
                layer_item: {
                  type: 'cutout_plane',
                  texture: cleanId,
                  position: [0, 1.4, -2.0],
                  size: [2.8, 2.8]
                }
              };
        this.lastAssetJson = JSON.stringify(snippet, null, 2);
        this.els.dropJsonOutput.textContent = this.lastAssetJson;
        this.showToast(`Textura ${file.name} aplicada (${mode})`);
      }
    } else {
      this.showToast(`Formato não suportado: .${ext}`);
    }
  }

  setProjectName(name) {
    this.els.projectInput.value = name;
  }

  setDuration(duration, fps) {
    this.els.scrubber.max = String(duration);
    this.els.fpsBadge.textContent = `${fps} FPS`;
    this.updateTime(0, duration);
  }

  setPlayingState(isPlaying) {
    this.els.btnPlay.textContent = isPlaying ? 'Pause' : 'Play';
  }

  setRecordingState(isRecording) {
    this.els.btnExportWebm.textContent = isRecording ? 'Gravando...' : 'Exportar WebM';
    this.els.btnExportWebm.disabled = isRecording;
  }

  updateTime(current, total) {
    this.els.scrubber.value = String(current);
    this.els.timeDisplay.textContent = `${this._fmt(current)} / ${this._fmt(total)}`;
  }

  updateCameraReadout(kf) {
    this.els.cameraReadout.textContent =
      `pos:    [${kf.pos.join(', ')}]\n` +
      `lookAt: [${kf.lookAt.join(', ')}]\n` +
      `fov:    ${kf.fov}`;
  }

  updateStatus(lines) {
    this.els.sceneStatus.textContent = lines.join('\n');
  }

  showToast(msg) {
    const el = this.els.toast;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
  }

  _fmt(sec) {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    const cs = Math.floor((sec % 1) * 100);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
  }

  async _copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
  }
}
