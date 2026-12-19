import * as THREE from 'three';
import { AssetLoader } from './assetLoader.js';
import { SceneBuilder } from './sceneBuilder.js';
import { CharacterSystem } from './characterSystem.js';
import { CameraSystem } from './cameraSystem.js';
import { TimelineEngine } from './timelineEngine.js';
import { EditorUI } from './editorUI.js';

const params = new URLSearchParams(window.location.search);
const IS_HEADLESS = params.get('headless') === '1';
const INITIAL_PROJECT = params.get('project') || 'demo';

if (IS_HEADLESS) {
  document.body.classList.add('headless-mode');
}

/**
 * Web Audio API preview player for browser playback.
 * Schedules ElevenLabs dialogue MP3s and optional BGM strictly aligned to currentTime.
 * Inactive in headless render mode (where FFmpeg muxes audio deterministically).
 */
class AudioPreviewPlayer {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.clips = []; // { id, start, duration, volume, buffer }
    this.activeSources = [];
    this.muted = false;
  }

  _ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 1;
      this.masterGain.connect(this.ctx.destination);
    }
    return true;
  }

  async loadFromProject(projectConfig, audioManifest) {
    this.stop();
    this.clips = [];
    if (IS_HEADLESS) return;

    const toFetch = [];
    if (audioManifest?.dialogues) {
      for (const entry of Object.values(audioManifest.dialogues)) {
        if (entry.file) {
          toFetch.push({
            id: entry.id,
            url: entry.file,
            start: Number(entry.absoluteStart ?? entry.localStart ?? 0),
            volume: 1.0
          });
        }
      }
    }

    const bgm = projectConfig?.assets?.audio?.bgm;
    if (bgm?.path) {
      toFetch.push({
        id: '__bgm__',
        url: bgm.path,
        start: 0,
        volume: Number(bgm.volume ?? 0.15),
        optional: true
      });
    }

    if (toFetch.length === 0) return;

    // Fetch raw ArrayBuffers now; decode on demand once AudioContext is unlocked
    for (const item of toFetch) {
      try {
        const res = await fetch(item.url);
        if (!res.ok) continue;
        const arrBuf = await res.arrayBuffer();
        this.clips.push({
          ...item,
          rawBuffer: arrBuf,
          audioBuffer: null
        });
      } catch {
        // Ignore missing optional audio files in preview
      }
    }
  }

  async playFrom(timelineTime) {
    this.stop();
    if (IS_HEADLESS || this.clips.length === 0) return;
    if (!this._ensureContext()) return;

    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        return;
      }
    }

    const now = this.ctx.currentTime;
    for (const clip of this.clips) {
      if (!clip.audioBuffer && clip.rawBuffer) {
        try {
          clip.audioBuffer = await this.ctx.decodeAudioData(clip.rawBuffer.slice(0));
        } catch {
          continue;
        }
      }
      if (!clip.audioBuffer) continue;

      const clipEnd = clip.start + clip.audioBuffer.duration;
      if (timelineTime >= clipEnd) continue;

      const delay = Math.max(0, clip.start - timelineTime);
      const offset = Math.max(0, timelineTime - clip.start);

      const src = this.ctx.createBufferSource();
      src.buffer = clip.audioBuffer;
      const gain = this.ctx.createGain();
      gain.gain.value = clip.volume;
      src.connect(gain);
      gain.connect(this.masterGain);

      try {
        src.start(now + delay, offset);
        this.activeSources.push(src);
      } catch {
        // Ignore invalid offset edge cases
      }
    }
  }

  stop() {
    for (const src of this.activeSources) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Already stopped
      }
    }
    this.activeSources = [];
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain) {
      this.masterGain.gain.value = this.muted ? 0 : 1;
    }
    return this.muted;
  }
}

class VideoEngine25D {
  constructor() {
    this.canvas = document.getElementById('render-canvas');
    this.stageContainer = document.getElementById('stage-container');
    this.viewportArea = document.getElementById('viewport-area');

    // 2D HUD elements
    this.hudTitles = document.getElementById('hud-titles');
    this.hudCards = document.getElementById('hud-cards');
    this.hudSubtitle = document.getElementById('hud-subtitle');
    this.hudTransition = document.getElementById('hud-transition');

    // Three.js Renderer (2.5D stylized cartoon settings)
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      preserveDrawingBuffer: true
    });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.assetLoader = new AssetLoader();
    this.sceneBuilder = new SceneBuilder(this.scene, this.assetLoader);
    this.characterSystem = new CharacterSystem(this.scene, this.assetLoader);
    this.cameraSystem = new CameraSystem(this.canvas, 1920, 1080, 'perspective');
    this.timeline = new TimelineEngine();
    this.audioPlayer = new AudioPreviewPlayer();

    this.projectName = INITIAL_PROJECT;
    this.projectConfig = null;
    this.activeSceneId = null;

    this.renderWidth = 1920;
    this.renderHeight = 1080;
    this.fps = 30;
    this.currentTime = 0;
    this.isPlaying = false;
    this._lastRafTimestamp = null;
    this._isRecordingWebM = false;

    this.ui = IS_HEADLESS ? null : new EditorUI(this);
    if (this.ui) {
      this.ui.setProjectName(INITIAL_PROJECT);
    }

    // Bind global deterministic API
    window.renderAtTime = (t) => this.renderAtTime(t);
    window.loadProject = (name) => this.loadProject(name);
    window.getVideoMeta = () => ({
      project: this.projectName,
      title: this.projectConfig?.meta?.title || this.projectName,
      width: this.renderWidth,
      height: this.renderHeight,
      fps: this.fps,
      totalDuration: this.timeline.totalDuration
    });
    window.__ENGINE_READY__ = false;

    window.addEventListener('resize', () => this._fitStageToViewport());

    this._init();
  }

  async _init() {
    await this.loadProject(this.projectName);
    window.__ENGINE_READY__ = true;
    if (!IS_HEADLESS) {
      this._startPreviewLoop();
    }
  }

  async loadProject(projectName) {
    this.projectName = projectName;
    this.setPlaying(false);

    const jsonUrl = `/projects/${projectName}/video.json?cb=${Math.random()}`;
    const res = await fetch(jsonUrl);
    if (!res.ok) {
      const msg = `Erro ao carregar ${jsonUrl} (${res.status})`;
      console.error(msg);
      this.ui?.showToast(msg);
      return;
    }

    this.projectConfig = await res.json();

    // Load optional ElevenLabs audio manifest
    let audioManifest = null;
    try {
      const mRes = await fetch(`/projects/${projectName}/audio/manifest.json?cb=${Math.random()}`);
      if (mRes.ok) {
        audioManifest = await mRes.json();
      }
    } catch {
      // Optional before generate_audio.py is run
    }

    await this._applyLoadedProject(this.projectConfig, audioManifest, projectName);
  }

  /**
   * Load an imported video.json object directly in the browser without restarting the server.
   */
  async loadProjectFromObject(configObj, labelName = 'imported') {
    this.setPlaying(false);
    this.projectName = labelName;
    this.projectConfig = configObj;
    await this._applyLoadedProject(configObj, null, labelName);
  }

  async _applyLoadedProject(configObj, audioManifest, labelName) {
    const meta = configObj.meta || {};
    this.renderWidth = meta.width || 1080;
    this.renderHeight = meta.height || 1920;
    this.fps = meta.fps || 30;

    this.cameraSystem.setMode(meta.cameraMode || 'perspective');
    this._applyResolution(this.renderWidth, this.renderHeight);

    this.timeline.load(configObj, audioManifest);
    await this.characterSystem.loadCast(configObj);
    await this.audioPlayer.loadFromProject(configObj, audioManifest);

    // Force rebuild of first scene
    this.activeSceneId = null;
    this.currentTime = 0;

    window.__ENGINE_META__ = window.getVideoMeta();

    this.ui?.setDuration(this.timeline.totalDuration, this.fps);
    this.ui?.setAspectValue(this.renderHeight > this.renderWidth ? '9:16' : '16:9');
    this.ui?.setGeneratorCast(configObj.cast || []);
    await this.renderAtTime(0);

    const castInfo = Array.from(this.characterSystem.characters.values())
      .map((c) => `${c.id}: ${c.kind}`)
      .join('\n');
    const audioCount = this.audioPlayer.clips.length;
    this.ui?.updateStatus([
      `Projeto: ${labelName}`,
      `Resolução: ${this.renderWidth}x${this.renderHeight}`,
      `Duração: ${this.timeline.totalDuration.toFixed(2)}s`,
      `Tema: ${configObj.scenes?.[0]?.environment?.theme || 'day_street'}`,
      `Áudio preview: ${audioCount} faixa(s)`,
      `Cast:\n${castInfo}`
    ]);
  }

  _applyResolution(width, height) {
    this.renderWidth = width;
    this.renderHeight = height;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, height, false);
    this.cameraSystem.resize(width, height);
    this._fitStageToViewport();
  }

  _fitStageToViewport() {
    if (IS_HEADLESS) {
      this.stageContainer.style.width = `${this.renderWidth}px`;
      this.stageContainer.style.height = `${this.renderHeight}px`;
      return;
    }

    const availW = Math.max(200, this.viewportArea.clientWidth - 32);
    const availH = Math.max(200, this.viewportArea.clientHeight - 32);
    const targetAspect = this.renderWidth / this.renderHeight;
    const availAspect = availW / availH;

    let displayW, displayH;
    if (availAspect > targetAspect) {
      displayH = availH;
      displayW = Math.floor(displayH * targetAspect);
    } else {
      displayW = availW;
      displayH = Math.floor(displayW / targetAspect);
    }

    this.stageContainer.style.width = `${displayW}px`;
    this.stageContainer.style.height = `${displayH}px`;
  }

  /**
   * 100% DETERMINISTIC RENDER ENTRY POINT.
   */
  async renderAtTime(t) {
    if (!this.projectConfig) return;

    this.currentTime = Math.max(0, Math.min(this.timeline.totalDuration, Number(t) || 0));
    const state = this.timeline.evaluate(this.currentTime);

    if (state.sceneWindow) {
      const sceneDef = state.sceneWindow.scene;
      if (this.activeSceneId !== sceneDef.id) {
        this.activeSceneId = sceneDef.id;
        await this.sceneBuilder.build(sceneDef, this.projectConfig);
      }

      // 1. Update camera FIRST so 2D billboard characters orient accurately toward current camera pos
      this.cameraSystem.updateAtTime(sceneDef.camera, state.localT, this.currentTime);

      // 2. Update deterministic clouds / particles
      this.sceneBuilder.updateAtTime(this.currentTime);

      // 3. Update 2D/3D characters (expressions, blinking, 2D lip-sync, billboard, squash & stretch)
      this.characterSystem.updateAtTime(
        state.characterStates,
        this.currentTime,
        this.cameraSystem.camera.position
      );
    }

    // 4. Update 2D HUD
    this._renderHUD(state);

    // 5. Render Three.js frame
    this.renderer.render(this.scene, this.cameraSystem.camera);

    // 6. Sync editor UI readouts
    if (this.ui) {
      this.ui.updateTime(this.currentTime, this.timeline.totalDuration);
      this.ui.updateCameraReadout(this.cameraSystem.getCurrentKeyframeJSON(this.currentTime));
    }
  }

  _renderHUD(state) {
    if (state.titles.length === 0) {
      this.hudTitles.innerHTML = '';
    } else {
      this.hudTitles.innerHTML = state.titles
        .map(
          (item) => `
          <div class="hud-title-box" style="opacity:${item.opacity.toFixed(3)}">
            <div class="hud-title-main">${this._escapeHtml(item.text)}</div>
            ${item.subtitle ? `<div class="hud-title-sub">${this._escapeHtml(item.subtitle)}</div>` : ''}
          </div>`
        )
        .join('');
    }

    if (state.cards.length === 0) {
      this.hudCards.innerHTML = '';
    } else {
      this.hudCards.innerHTML = state.cards
        .map(
          (card) => `
          <div class="hud-card pos-${card.position}" style="opacity:${card.opacity.toFixed(3)}">
            <div class="hud-card-title">${this._escapeHtml(card.title)}</div>
            <div class="hud-card-text">${this._escapeHtml(card.text)}</div>
          </div>`
        )
        .join('');
    }

    if (!state.subtitle) {
      this.hudSubtitle.classList.add('hidden');
      this.hudSubtitle.innerHTML = '';
    } else {
      const sub = state.subtitle;
      const chunkSize = 3;
      const activeIdx = Math.max(0, sub.activeWordIndex);
      const chunkStart = Math.floor(activeIdx / chunkSize) * chunkSize;
      const visibleWords = sub.words.slice(chunkStart, chunkStart + chunkSize);
      const wordsHtml = visibleWords
        .map((w, localIdx) => {
          const idx = chunkStart + localIdx;
          const cls =
            idx === sub.activeWordIndex
              ? 'word active'
              : idx < sub.activeWordIndex
                ? 'word spoken'
                : 'word';
          return `<span class="${cls}">${this._escapeHtml(w.word)}</span>`;
        })
        .join(' ');
      this.hudSubtitle.innerHTML = wordsHtml;
      this.hudSubtitle.classList.remove('hidden');
    }

    // Scene Day Transition overlay
    if (this.hudTransition) {
      if (!state.transition || state.transition.opacity <= 0.005) {
        this.hudTransition.classList.add('hidden');
        this.hudTransition.innerHTML = '';
      } else {
        const tr = state.transition;
        this.hudTransition.style.background = tr.color || '#111113';
        this.hudTransition.style.opacity = tr.opacity.toFixed(3);
        this.hudTransition.innerHTML = tr.label
          ? `<div class="transition-badge" style="transform:scale(${tr.scale.toFixed(3)})">${this._escapeHtml(tr.label)}</div>` +
            (tr.sublabel ? `<div class="transition-sub">${this._escapeHtml(tr.sublabel)}</div>` : '')
          : '';
        this.hudTransition.classList.remove('hidden');
      }
    }
  }

  _startPreviewLoop() {
    const tick = (rafTimestamp) => {
      requestAnimationFrame(tick);

      if (this._isRecordingWebM) return;

      if (this.isPlaying) {
        if (this._lastRafTimestamp !== null) {
          const stepSec = Math.min(0.1, (rafTimestamp - this._lastRafTimestamp) / 1000);
          let nextT = this.currentTime + stepSec;
          if (nextT >= this.timeline.totalDuration) {
            nextT = 0;
            this.audioPlayer.playFrom(0);
          }
          this.renderAtTime(nextT);
        }
        this._lastRafTimestamp = rafTimestamp;
      } else {
        this._lastRafTimestamp = null;
        if (this.cameraSystem.freeCamEnabled) {
          this.cameraSystem.controls.update();
          const state = this.timeline.evaluate(this.currentTime);
          this.characterSystem.updateAtTime(
            state.characterStates,
            this.currentTime,
            this.cameraSystem.camera.position
          );
          this.renderer.render(this.scene, this.cameraSystem.camera);
          this.ui?.updateCameraReadout(this.cameraSystem.getCurrentKeyframeJSON(this.currentTime));
        }
      }
    };
    requestAnimationFrame(tick);
  }

  // EditorUI Controller Methods
  togglePlay() {
    this.setPlaying(!this.isPlaying);
  }

  setPlaying(flag) {
    this.isPlaying = flag;
    this._lastRafTimestamp = null;
    this.ui?.setPlayingState(flag);
    if (flag) {
      this.audioPlayer.playFrom(this.currentTime);
    } else {
      this.audioPlayer.stop();
    }
  }

  toggleMute() {
    return this.audioPlayer.toggleMute();
  }

  seek(t) {
    this.audioPlayer.stop();
    this.renderAtTime(t);
  }

  setAspectPreset(preset) {
    if (preset === '9:16') {
      this._applyResolution(1080, 1920);
    } else {
      this._applyResolution(1920, 1080);
    }
    this.renderAtTime(this.currentTime);
  }

  setFreeCam(enabled) {
    this.cameraSystem.setFreeCam(enabled);
    this.renderAtTime(this.currentTime);
  }

  getCameraKeyframe() {
    return this.cameraSystem.getCurrentKeyframeJSON(this.currentTime);
  }

  updateCharacterGenerator(charId, patch) {
    const updated = this.characterSystem.updateCartoon2DConfig(charId, patch);
    if (updated) {
      this.renderAtTime(this.currentTime);
    }
    return updated;
  }

  getCharacterGeneratorConfig(charId) {
    return this.characterSystem.getCartoon2DConfig(charId);
  }

  async importDroppedGLB(blobUrl, id) {
    await this.characterSystem.addDroppedGLB(blobUrl, id);
    await this.renderAtTime(this.currentTime);
  }

  async importDroppedSprite2D(blobUrl, id) {
    await this.characterSystem.addDroppedSprite2D(blobUrl, id);
    await this.renderAtTime(this.currentTime);
  }

  async importDroppedTexture(blobUrl, mode) {
    await this.sceneBuilder.applyDroppedTexture(blobUrl, mode);
    await this.renderAtTime(this.currentTime);
  }

  async exportWebMPreview() {
    if (this._isRecordingWebM || !this.projectConfig) return;
    if (typeof MediaRecorder === 'undefined') {
      this.ui?.showToast('MediaRecorder não suportado neste navegador');
      return;
    }

    this.setPlaying(false);
    this._isRecordingWebM = true;
    this.ui?.setRecordingState(true);

    const stream = this.canvas.captureStream(this.fps);
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 6_000_000 });
    const chunks = [];

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    const donePromise = new Promise((resolve) => {
      recorder.onstop = resolve;
    });

    recorder.start();
    const totalFrames = Math.ceil(this.timeline.totalDuration * this.fps);
    const frameIntervalMs = 1000 / this.fps;

    for (let f = 0; f <= totalFrames; f++) {
      await this.renderAtTime(f / this.fps);
      await new Promise((r) => setTimeout(r, frameIntervalMs));
    }

    recorder.stop();
    await donePromise;

    const blob = new Blob(chunks, { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${this.projectName}_preview.webm`;
    a.click();
    URL.revokeObjectURL(url);

    this._isRecordingWebM = false;
    this.ui?.setRecordingState(false);
    this.ui?.showToast('Preview WebM exportado com sucesso');
  }

  _escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}

new VideoEngine25D();
