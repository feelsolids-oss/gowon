(function () {
  window.JinanTD = window.JinanTD || {};

  const BGM_STORAGE_KEY = 'jinan_td_bgm_enabled_v1';

  function midiToHz(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  // ==================== 3종 전용 OST 악보 데이터 (8마디 · 8분음표 64스텝) ====================
  // 1) 대기실 / 타이틀: 「진안고원의 아침」 (106 BPM, G Major Pentatonic, 따뜻하고 경쾌한 산들바람)
  const TRACK_LOBBY = {
    id: 'lobby',
    title: '진안고원의 아침',
    bpm: 106,
    stepDiv: 2, // 1박 = 2스텝 (8분음표)
    length: 64,
    volume: 0.42,
    // 8마디(각 8스텝) 코드 진행: G -> Em7 -> Cadd9 -> D -> G -> Bm7 -> Cadd9 -> D
    chords: [
      [55, 59, 62, 67],
      [52, 59, 62, 67],
      [48, 55, 62, 64],
      [50, 57, 62, 66],
      [55, 59, 62, 67],
      [59, 62, 66, 71],
      [48, 55, 62, 64],
      [50, 57, 60, 66],
    ],
    bass: [
      43, 0, 0, 43, 50, 0, 43, 0,
      40, 0, 0, 40, 47, 0, 40, 0,
      36, 0, 0, 36, 43, 0, 36, 0,
      38, 0, 0, 38, 45, 0, 45, 42,
      43, 0, 0, 43, 50, 0, 43, 0,
      47, 0, 0, 47, 54, 0, 47, 0,
      36, 0, 0, 43, 48, 0, 43, 0,
      38, 0, 45, 0, 50, 0, 45, 0,
    ],
    // 따뜻한 대금/플루트풍 5음계 멜로디 (MIDI, 0=쉼표)
    lead: [
      74, 0, 76, 79, 74, 0, 71, 0,
      67, 0, 69, 71, 74, 0, 0, 0,
      72, 0, 74, 76, 79, 0, 76, 74,
      71, 0, 69, 0, 69, 0, 0, 0,
      74, 0, 76, 79, 83, 0, 79, 0,
      78, 0, 74, 71, 74, 0, 0, 0,
      76, 0, 79, 76, 74, 0, 71, 69,
      67, 0, 69, 71, 74, 0, 0, 0,
    ],
    leadDur: 1.75,
    arpPattern: [0, 1, 2, 3, 2, 1, 3, 2],
    drums: {
      kick: [1, 0, 0, 0, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0],
      hat: [0, 1, 0, 1, 0, 1, 0, 1],
      soft: true,
    },
  };

  // 2) 일반 전투: 「수호대 출격! 마이산 방어전」 (128 BPM, D Major Heroic, 신나고 중독성 있는 타워디펜스 행진곡)
  const TRACK_BATTLE = {
    id: 'battle',
    title: '수호대 출격!',
    bpm: 128,
    stepDiv: 2,
    length: 64,
    volume: 0.46,
    // D -> A -> Bm -> G -> D -> G -> Em -> A
    chords: [
      [50, 57, 62, 66],
      [45, 52, 57, 61],
      [47, 54, 59, 62],
      [43, 50, 55, 59],
      [50, 57, 62, 66],
      [43, 50, 55, 59],
      [40, 47, 52, 55],
      [45, 52, 57, 61],
    ],
    bass: [
      38, 0, 50, 38, 0, 38, 45, 50,
      33, 0, 45, 33, 0, 33, 40, 45,
      35, 0, 47, 35, 0, 35, 42, 47,
      31, 0, 43, 31, 0, 31, 38, 43,
      38, 0, 50, 38, 0, 38, 45, 50,
      31, 0, 43, 31, 0, 31, 38, 43,
      40, 0, 52, 40, 0, 40, 47, 52,
      45, 0, 33, 45, 33, 45, 40, 45,
    ],
    // 경쾌한 영웅 테마 (A절 4마디 + B절 도약 4마디)
    lead: [
      74, 0, 74, 76, 78, 0, 74, 0,
      73, 0, 76, 0, 69, 0, 0, 0,
      71, 0, 74, 76, 78, 0, 81, 78,
      79, 0, 78, 76, 74, 0, 0, 0,
      81, 0, 78, 74, 78, 0, 81, 0,
      83, 0, 81, 79, 78, 0, 74, 0,
      76, 0, 79, 76, 74, 76, 78, 74,
      76, 0, 73, 0, 69, 0, 73, 76,
    ],
    leadDur: 1.25,
    arpPattern: [0, 2, 1, 3, 2, 3, 1, 2],
    drums: {
      kick: [1, 0, 0, 1, 0, 0, 1, 0],
      snare: [0, 0, 1, 0, 0, 0, 1, 0],
      hat: [1, 1, 1, 1, 1, 1, 1, 1],
      soft: false,
    },
  };

  // 3) 보스전: 「먹구름 대장 강림 · 천지탑 결전」 (142 BPM, D Minor, 긴박한 북소리 + 웅장한 결전 테마)
  const TRACK_BOSS = {
    id: 'boss',
    title: '천지탑 결전',
    bpm: 142,
    stepDiv: 2,
    length: 64,
    volume: 0.48,
    // Dm -> Bb -> Gm -> A7 -> Dm -> C -> Bb -> A7
    chords: [
      [50, 53, 57, 62],
      [46, 50, 53, 58],
      [43, 46, 50, 55],
      [45, 49, 52, 55],
      [50, 53, 57, 62],
      [48, 52, 55, 60],
      [46, 50, 53, 58],
      [45, 49, 52, 57],
    ],
    bass: [
      38, 38, 50, 38, 38, 50, 38, 45,
      34, 34, 46, 34, 34, 46, 34, 41,
      31, 31, 43, 31, 31, 43, 31, 38,
      33, 33, 45, 33, 33, 45, 37, 40,
      38, 38, 50, 38, 38, 50, 38, 45,
      36, 36, 48, 36, 36, 48, 36, 43,
      34, 34, 46, 34, 34, 46, 34, 41,
      33, 0, 45, 33, 37, 40, 43, 45,
    ],
    lead: [
      74, 0, 77, 0, 81, 0, 79, 77,
      74, 0, 70, 0, 74, 0, 0, 0,
      79, 0, 77, 74, 77, 0, 79, 0,
      81, 0, 79, 76, 73, 0, 0, 0,
      86, 0, 81, 77, 81, 0, 86, 0,
      84, 0, 81, 79, 76, 0, 79, 0,
      82, 0, 81, 79, 77, 79, 81, 77,
      76, 0, 73, 0, 69, 73, 76, 81,
    ],
    leadDur: 1.15,
    arpPattern: [0, 3, 1, 2, 0, 3, 2, 1],
    drums: {
      kick: [1, 0, 1, 0, 1, 0, 1, 1],
      snare: [0, 0, 1, 0, 0, 1, 1, 0],
      hat: [1, 1, 1, 1, 1, 1, 1, 1],
      soft: false,
      intense: true,
    },
  };

  const TRACKS = {
    lobby: TRACK_LOBBY,
    battle: TRACK_BATTLE,
    boss: TRACK_BOSS,
  };

  class BGMManager {
    constructor(soundManager) {
      this.sound = soundManager || null;
      this.enabled = this.loadPreference();
      this.ctx = null;
      this.masterGain = null;
      this.dryBus = null;
      this.delayNode = null;
      this.noiseBuffer = null;

      this.currentTrackId = null;
      this.desiredTrackId = 'lobby';
      this.isPlaying = false;
      this.isPausedByVisibility = false;
      this.stepIndex = 0;
      this.nextNoteTime = 0;
      this.timerId = null;
      this._unlocked = false;

      this.bindAutoUnlock();
      this.bindVisibility();
    }

    loadPreference() {
      try {
        const raw = localStorage.getItem(BGM_STORAGE_KEY);
        if (raw === '0') return false;
      } catch (_) {}
      return true;
    }

    savePreference() {
      try {
        localStorage.setItem(BGM_STORAGE_KEY, this.enabled ? '1' : '0');
      } catch (_) {}
    }

    bindAutoUnlock() {
      const unlock = () => {
        if (this._unlocked) return;
        this._unlocked = true;
        window.removeEventListener('pointerdown', unlock, true);
        window.removeEventListener('keydown', unlock, true);
        if (this.enabled && !this.isPausedByVisibility && this.desiredTrackId) {
          this.play(this.desiredTrackId);
        }
      };
      window.addEventListener('pointerdown', unlock, true);
      window.addEventListener('keydown', unlock, true);
    }

    bindVisibility() {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.isPausedByVisibility = true;
          this.pauseEngine();
        } else {
          this.isPausedByVisibility = false;
          if (this.enabled && this._unlocked && this.desiredTrackId) {
            this.play(this.desiredTrackId);
          }
        }
      });
    }

    getContext() {
      if (this.sound && this.sound.ctx) {
        this.ctx = this.sound.ctx;
      }
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        if (this.sound && !this.sound.ctx) {
          this.sound.ctx = this.ctx;
        }
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.masterGain) {
        this.setupAudioGraph(this.ctx);
      }
      return this.ctx;
    }

    setupAudioGraph(ctx) {
      // 따뜻한 로우패스 + 부드러운 컴프레서 + 은은한 공간감 딜레이 버스
      const masterFilter = ctx.createBiquadFilter();
      masterFilter.type = 'lowpass';
      masterFilter.frequency.value = 4400;
      masterFilter.Q.value = 0.7;

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.006;
      comp.release.value = 0.14;

      const masterGain = ctx.createGain();
      masterGain.gain.value = 0.0001;

      const dryBus = ctx.createGain();
      dryBus.gain.value = 1.0;

      // 은은한 스테레오 에코(가야금·플루트 울림)
      const delay = ctx.createDelay(0.5);
      delay.delayTime.value = 0.19;
      const delayFb = ctx.createGain();
      delayFb.gain.value = 0.24;
      const delayFilter = ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 2100;
      const wetGain = ctx.createGain();
      wetGain.gain.value = 0.2;

      dryBus.connect(masterFilter);
      dryBus.connect(delay);
      delay.connect(delayFilter);
      delayFilter.connect(delayFb);
      delayFb.connect(delay);
      delayFilter.connect(wetGain);
      wetGain.connect(masterFilter);

      masterFilter.connect(comp);
      comp.connect(masterGain);
      masterGain.connect(ctx.destination);

      this.dryBus = dryBus;
      this.masterGain = masterGain;
      this.delayNode = delay;

      // 타악기용 화이트 노이즈 버퍼 (1회 생성 재사용)
      const bufSize = Math.floor(ctx.sampleRate * 0.25);
      const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }

    setEnabled(flag) {
      this.enabled = Boolean(flag);
      this.savePreference();
      if (this.enabled) {
        this._unlocked = true;
        this.play(this.desiredTrackId || 'lobby');
      } else {
        this.stop();
      }
      return this.enabled;
    }

    toggle() {
      return this.setEnabled(!this.enabled);
    }

    play(trackId) {
      const targetId = TRACKS[trackId] ? trackId : 'lobby';
      this.desiredTrackId = targetId;

      if (!this.enabled || this.isPausedByVisibility) {
        return;
      }

      const ctx = this.getContext();
      if (!ctx) return;

      const track = TRACKS[targetId];
      if (this.isPlaying && this.currentTrackId === targetId) {
        // 이미 재생 중이면 볼륨만 부드럽게 유지
        this.rampMaster(track.volume, 0.25);
        return;
      }

      this.currentTrackId = targetId;
      this.stepIndex = 0;
      this.nextNoteTime = ctx.currentTime + 0.06;
      this.isPlaying = true;
      this.rampMaster(track.volume, 0.45);

      if (!this.timerId) {
        this.timerId = setInterval(() => this.schedulerTick(), 25);
      }
    }

    pauseEngine() {
      this.isPlaying = false;
      if (this.timerId) {
        clearInterval(this.timerId);
        this.timerId = null;
      }
      if (this.ctx && this.masterGain) {
        this.rampMaster(0.0001, 0.12);
      }
    }

    stop() {
      this.pauseEngine();
      this.currentTrackId = null;
    }

    rampMaster(targetVol, sec = 0.2) {
      if (!this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const g = this.masterGain.gain;
      g.cancelScheduledValues(now);
      g.setValueAtTime(Math.max(0.0001, g.value), now);
      g.linearRampToValueAtTime(Math.max(0.0001, targetVol), now + sec);
    }

    schedulerTick() {
      if (!this.isPlaying || !this.enabled || !this.ctx) return;
      if (this.ctx.state === 'suspended') return;
      const track = TRACKS[this.currentTrackId];
      if (!track) return;

      const stepSec = 60 / track.bpm / track.stepDiv;
      const lookahead = 0.13;

      while (this.nextNoteTime < this.ctx.currentTime + lookahead) {
        this.scheduleStep(track, this.stepIndex, this.nextNoteTime, stepSec);
        this.nextNoteTime += stepSec;
        this.stepIndex = (this.stepIndex + 1) % track.length;
      }
    }

    scheduleStep(track, step, time, stepSec) {
      const barIdx = Math.floor(step / 8) % track.chords.length;
      const beatInBar = step % 8;
      const chord = track.chords[barIdx];

      // 1) 베이스 라인
      const bassNote = track.bass[step];
      if (bassNote > 0) {
        this.playBass(midiToHz(bassNote), time, stepSec * 1.45, track.id === 'boss' ? 0.24 : 0.2);
      }

      // 2) 가야금/하프 플럭 아르페지오
      if (chord && chord.length > 0) {
        const arpIdx = track.arpPattern[beatInBar] % chord.length;
        const arpMidi = chord[arpIdx] + (track.id === 'lobby' ? 12 : 12);
        const pluckVol = track.id === 'lobby' ? 0.11 : 0.095;
        this.playPluck(midiToHz(arpMidi), time, stepSec * 1.6, pluckVol);

        // 마디 첫 박 부드러운 코드 패드 (풍성한 화음)
        if (beatInBar === 0) {
          this.playPadChord(chord, time, stepSec * 7.6, track.id === 'boss' ? 0.055 : 0.045);
        }
      }

      // 3) 메인 멜로디 (플루트/벨/보스 브라스 리드)
      const leadMidi = track.lead[step];
      if (leadMidi > 0) {
        const dur = stepSec * (track.leadDur || 1.3);
        if (track.id === 'lobby') {
          this.playFlute(midiToHz(leadMidi), time, dur, 0.14);
        } else if (track.id === 'battle') {
          this.playHeroLead(midiToHz(leadMidi), time, dur, 0.135);
        } else {
          this.playBossLead(midiToHz(leadMidi), time, dur, 0.145);
        }
      }

      // 4) 타악기 리듬 (킥 / 장구 스네어 / 하이햇)
      const d = track.drums;
      if (d) {
        if (d.kick[beatInBar]) {
          this.playKick(time, d.soft ? 0.16 : d.intense ? 0.34 : 0.26);
        }
        if (d.snare[beatInBar]) {
          this.playSnare(time, d.soft ? 0.06 : d.intense ? 0.16 : 0.11, d.soft);
        }
        if (d.hat[beatInBar]) {
          const hatAccent = beatInBar % 2 === 1 ? 1.15 : 0.7;
          this.playHat(time, (d.soft ? 0.025 : 0.042) * hatAccent);
        }
      }
    }

    // --- 악기 신디사이저 ---
    playPluck(freq, time, dur, vol) {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(freq * 4.5, time);
      filter.frequency.exponentialRampToValueAtTime(Math.max(300, freq * 1.4), time + dur);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(vol, time + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.dryBus);

      osc.start(time);
      osc.stop(time + dur + 0.03);
    }

    playPadChord(midis, time, dur, vol) {
      const ctx = this.ctx;
      const perNote = vol / Math.max(1, midis.length);
      for (const m of midis) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(midiToHz(m), time);

        gain.gain.setValueAtTime(0.0001, time);
        gain.gain.linearRampToValueAtTime(perNote, time + 0.08);
        gain.gain.setValueAtTime(perNote * 0.85, time + dur * 0.72);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

        osc.connect(gain);
        gain.connect(this.dryBus);

        osc.start(time);
        osc.stop(time + dur + 0.04);
      }
    }

    playBass(freq, time, dur, vol) {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, time);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(vol, time + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.dryBus);

      osc.start(time);
      osc.stop(time + dur + 0.03);
    }

    playFlute(freq, time, dur, vol) {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      const vib = ctx.createOscillator();
      const vibGain = ctx.createGain();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, time);

      vib.type = 'sine';
      vib.frequency.setValueAtTime(5.4, time);
      vibGain.gain.setValueAtTime(freq * 0.008, time);
      vib.connect(vibGain);
      vibGain.connect(osc.frequency);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(vol, time + 0.04);
      gain.gain.setValueAtTime(vol * 0.85, time + dur * 0.65);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

      osc.connect(gain);
      gain.connect(this.dryBus);

      osc.start(time);
      vib.start(time);
      osc.stop(time + dur + 0.04);
      vib.stop(time + dur + 0.04);
    }

    playHeroLead(freq, time, dur, vol) {
      const ctx = this.ctx;
      // 플루트 + 밝은 칩 벨 레이어로 게임 OST 느낌 강화
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, time);

      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2, time);

      const g2 = ctx.createGain();
      g2.gain.value = 0.22;

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3200, time);
      filter.frequency.exponentialRampToValueAtTime(1400, time + dur);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(vol, time + 0.015);
      gain.gain.setValueAtTime(vol * 0.8, time + dur * 0.65);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

      osc1.connect(filter);
      osc2.connect(g2);
      g2.connect(filter);
      filter.connect(gain);
      gain.connect(this.dryBus);

      osc1.start(time);
      osc2.start(time);
      osc1.stop(time + dur + 0.03);
      osc2.stop(time + dur + 0.03);
    }

    playBossLead(freq, time, dur, vol) {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2400, time);
      filter.frequency.exponentialRampToValueAtTime(900, time + dur);
      filter.Q.value = 1.6;

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(vol, time + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.dryBus);

      osc.start(time);
      osc.stop(time + dur + 0.03);
    }

    playKick(time, vol) {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(138, time);
      osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);

      gain.gain.setValueAtTime(vol, time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.13);

      osc.connect(gain);
      gain.connect(this.dryBus);

      osc.start(time);
      osc.stop(time + 0.15);
    }

    playSnare(time, vol, soft = false) {
      const ctx = this.ctx;
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = soft ? 1600 : 2100;
        filter.Q.value = 1.1;

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(vol, time);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + (soft ? 0.07 : 0.11));

        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.dryBus);

        src.start(time);
        src.stop(time + 0.13);
      }

      // 장구/우드림 바디 톤
      const body = ctx.createOscillator();
      const bGain = ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(soft ? 240 : 195, time);
      body.frequency.exponentialRampToValueAtTime(115, time + 0.06);

      bGain.gain.setValueAtTime(vol * 0.7, time);
      bGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.07);

      body.connect(bGain);
      bGain.connect(this.dryBus);
      body.start(time);
      body.stop(time + 0.08);
    }

    playHat(time, vol) {
      const ctx = this.ctx;
      if (!this.noiseBuffer) return;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 6800;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.035);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.dryBus);

      src.start(time);
      src.stop(time + 0.045);
    }
  }

  window.JinanTD.BGMManager = BGMManager;
  window.JinanTD.BGM_TRACKS = TRACKS;
})();
