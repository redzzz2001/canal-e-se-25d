/**
 * TimelineEngine: deterministically evaluates scenes, character action tracks,
 * expressions (from both tracks and dialogue), 2D mouth shapes, flipX direction,
 * ElevenLabs word timestamps, lip-sync intensity, and 2D HUD overlays
 * strictly as a pure function of time t (in seconds).
 */
export class TimelineEngine {
  constructor() {
    this.project = null;
    this.audioManifest = null;
    this.sceneWindows = [];
    this.totalDuration = 0;
  }

  load(projectConfig, audioManifest = null) {
    this.project = projectConfig;
    this.audioManifest = audioManifest || { dialogues: {} };
    this.sceneWindows = [];

    let cursor = 0;
    for (const scene of projectConfig.scenes || []) {
      const duration = Math.max(0.1, Number(scene.duration) || 5.0);
      this.sceneWindows.push({
        scene,
        start: cursor,
        end: cursor + duration,
        duration
      });
      cursor += duration;
    }
    this.totalDuration = cursor || 1.0;
  }

  /**
   * Evaluate complete timeline state at exact time t.
   */
  evaluate(t) {
    const clampedT = Math.max(0, Math.min(this.totalDuration, t));
    if (this.sceneWindows.length === 0) {
      return {
        sceneWindow: null,
        localT: 0,
        characterStates: new Map(),
        subtitle: null,
        titles: [],
        cards: [],
        xray: null
      };
    }

    let activeWindow = this.sceneWindows[this.sceneWindows.length - 1];
    for (const win of this.sceneWindows) {
      if (clampedT >= win.start && clampedT < win.end) {
        activeWindow = win;
        break;
      }
    }

    const localT = Math.max(0, clampedT - activeWindow.start);
    const scene = activeWindow.scene;

    // 1. Evaluate Narration / Dialogue, Word-Synced Subtitles & optional Lip-Sync
    const lipSyncByChar = new Map();
    const mouthShapeByChar = new Map();
    const dialogueExprByChar = new Map();
    let activeSubtitle = null;

    const spokenEntries = [
      ...(scene.narration || []).map((n) => ({ ...n, characterId: 'narrator' })),
      ...(scene.dialogue || [])
    ];

    for (const dlg of spokenEntries) {
      const timing = this._resolveDialogueTiming(dlg);
      if (localT >= timing.start && localT <= timing.end) {
        const relT = localT - timing.start;
        const words = timing.words;

        let activeWordIndex = -1;
        let lastSpokenIndex = 0;
        let speakingEnergy = 0;
        let activeWordProgress = 0;
        let mouthShape = 'closed';

        for (let i = 0; i < words.length; i++) {
          const w = words[i];
          if (relT >= w.start) {
            lastSpokenIndex = i;
          }
          if (relT >= w.start && relT <= w.end) {
            activeWordIndex = i;
            const wDur = Math.max(0.05, w.end - w.start);
            const wProg = (relT - w.start) / wDur;
            activeWordProgress = wProg;
            const syllables = Math.max(1, Math.min(4, Math.ceil(w.word.length / 3)));
            const env = Math.sin(wProg * Math.PI);
            const osc = 0.55 + 0.45 * Math.abs(Math.sin(wProg * Math.PI * syllables));
            speakingEnergy = Math.max(0, Math.min(1, env * osc));
            mouthShape = this._wordToMouthShape(w.word, wProg, speakingEnergy);
            break;
          }
        }

        const isNarrator = !dlg.characterId || dlg.characterId === 'narrator';
        if (!isNarrator) {
          // Only drive character lip-sync if explicitly assigned to a cast character
          lipSyncByChar.set(dlg.characterId, speakingEnergy);
          mouthShapeByChar.set(dlg.characterId, mouthShape);
          if (dlg.expression) {
            dialogueExprByChar.set(dlg.characterId, dlg.expression);
          }
        }

        const speaker = isNarrator
          ? null
          : (this.project.cast || []).find((c) => c.id === dlg.characterId);

        activeSubtitle = {
          id: dlg.id,
          characterId: isNarrator ? 'narrator' : dlg.characterId,
          speakerName: isNarrator ? null : (speaker?.name || dlg.characterId),
          text: dlg.text,
          words,
          activeWordIndex,
          activeWordProgress,
          displayWordIndex: activeWordIndex >= 0 ? activeWordIndex : lastSpokenIndex
        };
      }
    }

    // 2. Evaluate Tracks (character actions, expressions, visibility, movement + 2D titles/cards)
    const characterStates = new Map();
    const visibleSet = Array.isArray(scene.castVisible) ? new Set(scene.castVisible) : null;

    for (const member of this.project.cast || []) {
      const defaultExpr = member.expression || 'neutral';
      const dlgExpr = dialogueExprByChar.get(member.id);
      const lip = lipSyncByChar.get(member.id) || 0;
      const expr = dlgExpr || defaultExpr;
      const mouth =
        mouthShapeByChar.get(member.id) ||
        (expr === 'happy' ? 'smile' : 'closed');

      characterStates.set(member.id, {
        visible: visibleSet ? visibleSet.has(member.id) : true,
        action: 'idle',
        expression: expr,
        mouthShape: mouth,
        localTime: localT,
        lipSync: lip,
        position: null,
        rotationY: null,
        flipX: Boolean(member.flipX)
      });
    }

    const titles = [];
    const cards = [];
    const callouts = [];

    for (const track of scene.tracks || []) {
      const start = Number(track.time) || 0;
      const dur = Number(track.duration) || 2.0;
      const end = start + dur;
      if (localT < start || localT > end) continue;

      const trackLocalT = localT - start;
      const progress = Math.max(0, Math.min(1, trackLocalT / dur));

      if (track.type === 'callout' || track.type === 'burst') {
        const popIn = Math.min(1, trackLocalT / 0.22);
        const c1 = 1.8;
        const c3 = c1 + 1;
        const popScale = 1 + c3 * Math.pow(popIn - 1, 3) + c1 * Math.pow(popIn - 1, 2);
        callouts.push({
          kind: track.type,
          text: track.text || '',
          subtext: track.subtext || '',
          color: track.color || (track.type === 'burst' ? '#e8452c' : '#facc15'),
          x: track.x ?? 50,
          y: track.y ?? 24,
          tilt: track.tilt ?? -4,
          scale: Math.max(0.01, popScale),
          opacity: this._fadeEnvelope(progress, 0.06, 0.14)
        });
      } else if (track.type === 'title') {
        titles.push({
          text: track.text || '',
          subtitle: track.subtitle || '',
          progress,
          opacity: this._fadeEnvelope(progress, 0.14, 0.14)
        });
      } else if (track.type === 'card') {
        cards.push({
          title: track.title || '',
          text: track.text || '',
          position: track.position || 'top-right',
          progress,
          opacity: this._fadeEnvelope(progress, 0.12, 0.12)
        });
      } else if (track.target && characterStates.has(track.target)) {
        const st = characterStates.get(track.target);
        if (track.action) {
          st.action = track.action;
          st.localTime = trackLocalT;
        }
        if (track.expression) {
          st.expression = track.expression;
          if (st.lipSync <= 0.08 && track.expression === 'happy') {
            st.mouthShape = 'smile';
          }
        }
        if (track.fromPos && track.toPos) {
          st.position = [
            track.fromPos[0] + (track.toPos[0] - track.fromPos[0]) * progress,
            track.fromPos[1] + (track.toPos[1] - track.fromPos[1]) * progress,
            track.fromPos[2] + (track.toPos[2] - track.fromPos[2]) * progress
          ];
          const dx = track.toPos[0] - track.fromPos[0];
          if (Math.abs(dx) > 0.05) {
            st.flipX = dx < 0;
          }
        }
        if (track.flipX !== undefined) {
          st.flipX = Boolean(track.flipX);
        }
        if (track.rotationY !== undefined) {
          st.rotationY = track.rotationY;
        }
      }
    }

    // 3. Evaluate Deterministic Scene Transitions (fade-out / cartoon day card fade-in)
    let transition = null;
    const tIn = scene.transitionIn;
    const tOut = scene.transitionOut;

    if (tIn && localT < (tIn.duration || 1.0)) {
      const dur = tIn.duration || 1.0;
      const p = Math.max(0, Math.min(1, localT / dur));
      // Hold full opacity for first 55%, then smoothly fade out to reveal scene
      const opacity = p < 0.55 ? 1.0 : Math.max(0, 1 - (p - 0.55) / 0.45);
      const scale = p < 0.25 ? 0.82 + (p / 0.25) * 0.22 : 1.04 - Math.min(1, (p - 0.25) / 0.3) * 0.04;
      transition = {
        opacity,
        scale,
        label: tIn.label || '',
        sublabel: tIn.sublabel || '',
        color: tIn.color || '#111113'
      };
    } else if (tOut && localT > activeWindow.duration - (tOut.duration || 0.35)) {
      const dur = tOut.duration || 0.35;
      const rem = activeWindow.duration - localT;
      const opacity = Math.max(0, Math.min(1, 1 - rem / dur));
      transition = {
        opacity,
        scale: 1.0,
        label: '',
        sublabel: '',
        color: tOut.color || '#111113'
      };
    }

    const xray = scene.xray
      ? {
          showLiquid: scene.xray.showLiquid !== false && Boolean(scene.xray.liquidColor) && String(scene.xray.liquidColor).toLowerCase() !== 'none',
          liquidColor: scene.xray.liquidColor || null,
          targetOrgan: (scene.xray.targetOrgan || 'stomach').toLowerCase(),
          effect: (scene.xray.effect || 'overdrive').toLowerCase(),
          label: scene.xray.label || 'RAIO-X INTERNO',
          progress: Math.max(0, Math.min(1, localT / Math.max(0.1, activeWindow.duration))),
          time: localT
        }
      : null;

    return {
      sceneWindow: activeWindow,
      localT,
      characterStates,
      subtitle: activeSubtitle,
      titles,
      cards,
      callouts,
      transition,
      xray
    };
  }

  /**
   * Deterministically map active word + progress to a 2D cartoon mouth shape:
   * 'closed' | 'O' | 'A' | 'smile'
   */
  _wordToMouthShape(word, progress, energy) {
    if (energy < 0.14) return 'closed';
    const clean = word.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const idx = Math.min(clean.length - 1, Math.floor(progress * clean.length));
    const ch = clean[idx] || '';

    if (ch === 'o' || ch === 'u' || ch === 'w') return 'O';
    if (ch === 'a' || ch === 'e' || ch === 'h') return 'A';
    if (ch === 'i' || ch === 'y' || ch === 's' || ch === 'z') return 'smile';
    if (ch === 'm' || ch === 'b' || ch === 'p') return 'closed';
    return energy > 0.55 ? 'A' : 'O';
  }

  _resolveDialogueTiming(dlg) {
    const start = Number(dlg.startTime) || 0;
    const manifestEntry = this.audioManifest?.dialogues?.[dlg.id];

    if (manifestEntry && Array.isArray(manifestEntry.words) && manifestEntry.words.length > 0) {
      const duration = manifestEntry.duration || manifestEntry.words[manifestEntry.words.length - 1].end;
      return {
        start,
        end: start + duration,
        words: manifestEntry.words
      };
    }

    const tokens = (dlg.text || '').trim().split(/\s+/).filter(Boolean);
    const totalChars = Math.max(1, tokens.reduce((acc, w) => acc + w.length, 0));
    const estDuration = Number(dlg.duration) || Math.max(1.2, tokens.length * 0.34);

    let cursor = 0;
    const words = tokens.map((word) => {
      const weight = Math.max(2, word.length) / (totalChars + tokens.length);
      const wDur = estDuration * weight;
      const item = { word, start: cursor, end: cursor + wDur };
      cursor += wDur;
      return item;
    });

    return {
      start,
      end: start + estDuration,
      words
    };
  }

  _fadeEnvelope(progress, fadeIn, fadeOut) {
    if (progress < fadeIn) return Math.max(0, progress / fadeIn);
    if (progress > 1 - fadeOut) return Math.max(0, (1 - progress) / fadeOut);
    return 1;
  }
}
