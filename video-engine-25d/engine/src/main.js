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
    this.hudCallouts = document.getElementById('hud-callouts');
    this.hudSubtitle = document.getElementById('hud-subtitle');
    this.hudTransition = document.getElementById('hud-transition');
    this.hudXray = document.getElementById('hud-xray');
    this.hudXrayCtx = this.hudXray ? this.hudXray.getContext('2d') : null;

    // Three.js Renderer (2.5D stylized cartoon settings + logarithmicDepthBuffer to eliminate Z-fighting!)
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      preserveDrawingBuffer: true,
      logarithmicDepthBuffer: true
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
    document.body.classList.toggle('cutaway-mode', meta.subtitleStyle === 'cutaway');
    document.body.classList.toggle('magic-city-mode', meta.subtitleStyle === 'magic_city');
    document.body.classList.toggle('patos-viral-mode', meta.subtitleStyle === 'patos_viral');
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
      this.cameraSystem.updateAtTime(sceneDef.camera, state.localT, this.currentTime, sceneDef.shakes);

      // 2. Update deterministic clouds / particles / 3D cutaway construction
      this.sceneBuilder.updateAtTime(this.currentTime, state.localT, state.sceneWindow.duration);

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

    if (this.hudCallouts) {
      const list = state.callouts || [];
      if (list.length === 0) {
        this.hudCallouts.innerHTML = '';
      } else {
        this.hudCallouts.innerHTML = list
          .map((c) => {
            const cls = c.kind === 'burst' ? 'hud-burst' : 'hud-callout';
            const style = `left:${c.x}%;top:${c.y}%;opacity:${c.opacity.toFixed(3)};transform:translate(-50%,-50%) rotate(${c.tilt}deg) scale(${c.scale.toFixed(3)});--callout-color:${c.color};`;
            return `<div class="${cls}" style="${style}"><span class="callout-main">${this._escapeHtml(c.text)}</span>${c.subtext ? `<span class="callout-sub">${this._escapeHtml(c.subtext)}</span>` : ''}</div>`;
          })
          .join('');
      }
    }

    if (!state.subtitle) {
      this.hudSubtitle.classList.add('hidden');
      this.hudSubtitle.innerHTML = '';
    } else {
      const sub = state.subtitle;
      const chunkSize = Number(this.projectConfig?.meta?.subtitleChunkSize) || 3;
      const displayIdx = Math.max(0, sub.displayWordIndex ?? sub.activeWordIndex ?? 0);
      const chunkStart = Math.floor(displayIdx / chunkSize) * chunkSize;
      const visibleWords = sub.words.slice(chunkStart, chunkStart + chunkSize);
      const wProg = sub.activeWordProgress ?? 0.5;
      const pop = 1.0 + Math.sin(Math.min(1, wProg * 3.0) * Math.PI) * 0.14;
      const wordsHtml = visibleWords
        .map((w, localIdx) => {
          const idx = chunkStart + localIdx;
          const isAct = idx === displayIdx;
          const cls = isAct ? 'word active' : idx < displayIdx ? 'word spoken' : 'word';
          const st = isAct ? ` style="transform:scale(${pop.toFixed(3)})"` : '';
          return `<span class="${cls}"${st}>${this._escapeHtml(w.word)}</span>`;
        })
        .join(' ');
      this.hudSubtitle.innerHTML = wordsHtml;
      this.hudSubtitle.classList.remove('hidden');
    }

    // X-Ray Internal Organs Overlay
    this._renderXrayOverlay(state.xray);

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

  _renderXrayOverlay(xray) {
    if (!this.hudXray || !this.hudXrayCtx) return;
    if (!xray) {
      this.hudXray.classList.add('hidden');
      return;
    }

    this.hudXray.classList.remove('hidden');
    const ctx = this.hudXrayCtx;
    const w = this.hudXray.width;
    const h = this.hudXray.height;
    const p = xray.progress || 0;
    const t = xray.time || 0;
    const cx = w / 2;
    const showLiquid = xray.showLiquid !== false && Boolean(xray.liquidColor) && String(xray.liquidColor).toLowerCase() !== 'none';
    const liquidColor = showLiquid ? xray.liquidColor : '#38bdf8';
    const targetOrgan = xray.targetOrgan || 'stomach';
    const effect = xray.effect || 'overdrive';

    ctx.clearRect(0, 0, w, h);

    // 1. Dark medical X-Ray background
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, 'rgba(5, 18, 38, 0.94)');
    bg.addColorStop(1, 'rgba(8, 32, 58, 0.95)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle scanlines
    ctx.fillStyle = 'rgba(34, 211, 238, 0.05)';
    for (let y = 0; y < h; y += 8) {
      ctx.fillRect(0, y, w, 2);
    }

    // 2. Top Header Badge
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(24, 18, w - 48, 52, 14);
    ctx.fill();
    ctx.stroke();

    // Pulsing live dot
    const dotAlpha = 0.5 + 0.5 * Math.sin(t * 8);
    ctx.fillStyle = `rgba(239, 68, 68, ${dotAlpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(52, 44, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 24px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((xray.label || 'RAIO-X INTERNO').toUpperCase(), cx + 10, 45);
    ctx.restore();

    // 3. Glowing Cyan Body Silhouette (Head + Neck + Torso)
    ctx.save();
    ctx.fillStyle = 'rgba(34, 211, 238, 0.08)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
    ctx.lineWidth = 5;
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 14;

    // Head
    ctx.beginPath();
    ctx.ellipse(cx, 158, 68, 76, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Neck & Torso
    ctx.beginPath();
    ctx.moveTo(cx - 28, 230);
    ctx.lineTo(cx - 28, 264);
    ctx.quadraticCurveTo(cx - 120, 274, cx - 134, 345);
    ctx.lineTo(cx - 122, 610);
    ctx.quadraticCurveTo(cx, 636, cx + 122, 610);
    ctx.lineTo(cx + 134, 345);
    ctx.quadraticCurveTo(cx + 120, 274, cx + 28, 264);
    ctx.lineTo(cx + 28, 230);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Helper for target organ color/effect
    const damageFactor = Math.max(0, Math.min(1, (p - 0.25) / 0.65));
    const isTarget = (name) => targetOrgan === name;
    const organFill = (name, baseColor) => {
      if (!isTarget(name) || damageFactor <= 0.02) return baseColor;
      if (effect === 'burn') return damageFactor > 0.45 ? '#ef4444' : '#f97316';
      if (effect === 'dehydrate') return '#92400e';
      if (effect === 'overdrive') return '#dc2626';
      if (effect === 'freeze') return '#67e8f9';
      return '#f97316';
    };

    // 4. BRAIN
    ctx.save();
    const brainScale = isTarget('brain') && effect === 'dehydrate' ? 1 - damageFactor * 0.18 : 1;
    ctx.translate(cx, 134);
    ctx.scale(brainScale, brainScale);
    ctx.fillStyle = organFill('brain', '#f472b6');
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(-20, 0, 26, 30, -0.2, 0, Math.PI * 2);
    ctx.ellipse(20, 0, 26, 30, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 5. ESOPHAGUS TUBE (Mouth -> Stomach)
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.75)';
    ctx.lineWidth = 20;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, 196);
    ctx.lineTo(cx, 442);
    ctx.quadraticCurveTo(cx, 466, cx + 22, 474);
    ctx.stroke();
    ctx.restore();

    // 6. LUNGS
    ctx.save();
    const lungBreath = 1 + Math.sin(t * 3.5) * 0.035;
    ctx.translate(cx, 355);
    ctx.scale(lungBreath, lungBreath);
    ctx.fillStyle = organFill('lungs', '#fb7185');
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    // Left lung
    ctx.beginPath();
    ctx.ellipse(-56, 0, 38, 66, 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Right lung
    ctx.beginPath();
    ctx.ellipse(56, 0, 38, 66, -0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 7. HEART
    ctx.save();
    const heartSpeed = isTarget('heart') && effect === 'overdrive' ? 22 : 7;
    const heartPulse = 1 + Math.abs(Math.sin(t * heartSpeed)) * (isTarget('heart') ? 0.18 : 0.08);
    ctx.translate(cx + 18, 362);
    ctx.scale(heartPulse, heartPulse);
    ctx.fillStyle = organFill('heart', '#e11d48');
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 26);
    ctx.bezierCurveTo(-34, 4, -34, -26, -12, -26);
    ctx.bezierCurveTo(-2, -26, 0, -14, 0, -12);
    ctx.bezierCurveTo(0, -14, 2, -26, 12, -26);
    ctx.bezierCurveTo(34, -26, 34, 4, 0, 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 8. STOMACH
    ctx.save();
    const stomScale = isTarget('stomach') && effect === 'dehydrate' ? 1 - damageFactor * 0.15 : 1;
    ctx.translate(cx + 12, 495);
    ctx.scale(stomScale, stomScale);
    ctx.fillStyle = organFill('stomach', '#fb923c');
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-14, -36);
    ctx.bezierCurveTo(56, -44, 72, 26, 18, 48);
    ctx.bezierCurveTo(-24, 62, -56, 30, -34, -2);
    ctx.bezierCurveTo(-24, -16, -24, -28, -14, -36);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 9. KIDNEYS
    ctx.save();
    ctx.fillStyle = organFill('kidneys', '#b91c1c');
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + side * 66, 558, 19, 30, side * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // 10. ANIMATED LIQUID FLOW DOWN ESOPHAGUS INTO STOMACH/TARGET (ONLY when episode actually involves drinking/ingesting a liquid!)
    if (showLiquid && p > 0.02) {
      const flowEndY = 196 + Math.min(1, p / 0.45) * 260;
      ctx.save();
      ctx.strokeStyle = liquidColor;
      ctx.shadowColor = liquidColor;
      ctx.shadowBlur = 16;
      ctx.lineWidth = 12;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, 196);
      ctx.lineTo(cx, flowEndY);
      ctx.stroke();

      // Animated glowing liquid droplets
      ctx.fillStyle = liquidColor;
      for (let i = 0; i < 4; i++) {
        const dropY = 200 + ((t * 180 + i * 68) % Math.max(20, flowEndY - 196));
        ctx.beginPath();
        ctx.arc(cx + Math.sin(t * 8 + i) * 3, dropY, 7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 11. DYNAMIC EFFECT PARTICLES ON TARGET ORGAN
    const organCenters = {
      brain: [cx, 134],
      lungs: [cx, 355],
      heart: [cx + 18, 362],
      stomach: [cx + 18, 495],
      kidneys: [cx, 558]
    };
    const [ox, oy] = organCenters[targetOrgan] || [cx + 18, 495];

    if (damageFactor > 0.05) {
      ctx.save();
      if (effect === 'burn') {
        // Sizzling acid/fire bubbles + rising smoke
        for (let i = 0; i < 9; i++) {
          const phase = (t * 2.2 + i * 0.43) % 1;
          const bx = ox + Math.sin(i * 2.1 + t * 4) * 36;
          const by = oy + 14 - phase * 68;
          const r = (1 - phase) * 12 + 3;
          ctx.fillStyle = i % 2 === 0 ? liquidColor : `rgba(255, 120, 20, ${(1 - phase).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(bx, by, r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (effect === 'overdrive') {
        // Pulsing danger rings + sparks
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 4;
        const ringR = 26 + ((t * 60) % 42);
        ctx.globalAlpha = Math.max(0, 1 - (ringR - 26) / 42);
        ctx.beginPath();
        ctx.arc(ox, oy, ringR, 0, Math.PI * 2);
        ctx.stroke();
      } else if (effect === 'freeze') {
        // Icy frost spikes
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 4;
        for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) {
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(ox + Math.cos(a) * (30 + damageFactor * 24), oy + Math.sin(a) * (30 + damageFactor * 24));
          ctx.stroke();
        }
      } else if (effect === 'dehydrate') {
        // Dark dry cracks
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(ox - 24, oy - 12);
        ctx.lineTo(ox - 4, oy + 4);
        ctx.lineTo(ox + 18, oy - 8);
        ctx.moveTo(ox - 4, oy + 4);
        ctx.lineTo(ox + 6, oy + 24);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 12. Bottom Damage / Intensity Bar
    const pct = Math.round(damageFactor * 100);
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.beginPath();
    ctx.roundRect(32, h - 64, w - 64, 42, 12);
    ctx.fill();

    const barW = Math.max(12, ((w - 76) * pct) / 100);
    ctx.fillStyle = effect === 'freeze' ? '#38bdf8' : pct > 65 ? '#ef4444' : '#f59e0b';
    ctx.beginPath();
    ctx.roundRect(38, h - 58, barW, 30, 8);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`IMPACTO INTERNO: ${pct}%`, cx, h - 43);
    ctx.restore();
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
