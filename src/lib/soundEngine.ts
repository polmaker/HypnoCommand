'use client';

import { AudioOutputMode } from '@/types/hypno';

type TranceBand = 'induction' | 'deepening' | 'emergence';

class HypnoSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private muted = false;
  private outputMode: AudioOutputMode = 'headphone';

  // トランス用オーディオノード
  private tranceActive = false;
  private oscL: OscillatorNode | null = null;
  private oscR: OscillatorNode | null = null;
  private tranceGain: GainNode | null = null;
  private isoLfo: OscillatorNode | null = null;
  private isoLfoGain: GainNode | null = null;

  // ピンクノイズ用
  private pinkBuffer: AudioBuffer | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
  private noiseGain: GainNode | null = null;

  // iOS interrupted 通知コールバック
  private onInterruptedListeners = new Set<(interrupted: boolean) => void>();

  onInterruptedChange(cb: (interrupted: boolean) => void): () => void {
    this.onInterruptedListeners.add(cb);
    return () => this.onInterruptedListeners.delete(cb);
  }

  private notifyInterrupted(interrupted: boolean) {
    for (const cb of this.onInterruptedListeners) {
      cb(interrupted);
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      // iOS Safari 消音スイッチ貫通対策
      try {
        const nav = navigator as unknown as {
          audioSession?: { type: string };
        };
        if (nav.audioSession) {
          nav.audioSession.type = 'playback';
        }
      } catch {
        // ignore
      }

      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.85, ctx.currentTime);

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-12, ctx.currentTime);
      comp.knee.setValueAtTime(18, ctx.currentTime);
      comp.ratio.setValueAtTime(4, ctx.currentTime);
      comp.attack.setValueAtTime(0.005, ctx.currentTime);
      comp.release.setValueAtTime(0.15, ctx.currentTime);

      master.connect(comp);
      comp.connect(ctx.destination);

      ctx.onstatechange = () => {
        const st = ctx.state as string;
        if (st === 'interrupted') {
          this.notifyInterrupted(true);
        } else if (st === 'running') {
          this.notifyInterrupted(false);
        }
      };

      this.ctx = ctx;
      this.masterGain = master;
      this.compressor = comp;
    }

    if (this.ctx.state === 'suspended' || (this.ctx.state as string) === 'interrupted') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlock(): void {
    this.ensureContext();
  }

  setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        mute ? 0.0001 : 0.85,
        this.ctx.currentTime,
        0.015
      );
    }
    if (mute) {
      this.stopDrone();
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  /** 催眠アンカー音（シンギングボウル／クリスタル風の倍音チャイム） */
  playHypnoAnchor(variant: 'command' | 'trance' = 'command'): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const base = variant === 'trance' ? 396 : 432;
    const harmonics = [
      { freq: base, gain: 0.14, decay: 2.2 },
      { freq: base * 1.5, freqEnd: base * 1.5, gain: 0.07, decay: 1.7 },
      { freq: base * 2, gain: 0.035, decay: 1.2 },
    ];

    for (const h of harmonics) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(h.freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(h.gain, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + h.decay);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + h.decay + 0.05);
    }
  }

  /** 鐘の音（clear: 澄んだ催眠ベル / deep: 重厚な鐘 / chime: チーンと響くおりん風） */
  playHypnoBell(variant: 'clear' | 'deep' | 'chime' = 'clear'): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const partials =
      variant === 'chime'
        ? [
            { freq: 1046.5, gain: 0.14, decay: 4.2 }, // 基音 C6
            { freq: 1049.8, gain: 0.11, decay: 4.0 }, // 3.3Hzのうなり（おりん特有の揺らぎ）
            { freq: 2093.0, gain: 0.05, decay: 2.2 }, // 2倍音
            { freq: 2890.0, gain: 0.045, decay: 0.22 }, // 金属打音「チ」のアタック
            { freq: 4320.0, gain: 0.03, decay: 0.12 },
          ]
        : variant === 'deep'
        ? [
            { freq: 196, gain: 0.16, decay: 3.4 },
            { freq: 197.5, gain: 0.12, decay: 3.2 }, // 微妙なうなり
            { freq: 294, gain: 0.09, decay: 2.6 },
            { freq: 392, gain: 0.07, decay: 2.2 },
            { freq: 588, gain: 0.04, decay: 1.5 },
          ]
        : [
            { freq: 528, gain: 0.14, decay: 2.6 },
            { freq: 528 * 2.0, gain: 0.06, decay: 1.9 },
            { freq: 528 * 2.756, gain: 0.045, decay: 1.4 }, // 金属ベルの非整数倍音
            { freq: 528 * 5.404, gain: 0.02, decay: 0.8 },
          ];

    for (const p of partials) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(p.gain, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + p.decay + 0.06);
    }
  }

  setOutputMode(mode: AudioOutputMode): void {
    this.outputMode = mode;
    if (this.tranceActive) {
      this.stopDrone();
      this.startDrone('deepening');
    }
  }

  getOutputMode(): AudioOutputMode {
    return this.outputMode;
  }

  /** Paul Kellet 6段IIR近似による 20秒ループ ピンクノイズバッファ生成 */
  private getOrCreatePinkNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.pinkBuffer && this.pinkBuffer.sampleRate === ctx.sampleRate) {
      return this.pinkBuffer;
    }
    const length = ctx.sampleRate * 20;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const output = buffer.getChannelData(0);

    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }

    // 終端50msの簡易クロスフェードでループ継ぎ目を滑らかにする
    const fadeSamples = Math.min(Math.floor(ctx.sampleRate * 0.05), length / 4);
    for (let i = 0; i < fadeSamples; i++) {
      const ratio = i / fadeSamples;
      output[i] *= ratio;
      output[length - 1 - i] *= ratio;
    }

    this.pinkBuffer = buffer;
    return buffer;
  }

  /** リアルな Lub-Dub 2連心拍音（LPF 180Hz） */
  playHeartbeat(intensity01 = 0.3): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const lubVol = Math.min(0.26, 0.12 + intensity01 * 0.14);
    const dubVol = lubVol * 0.65;

    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(180, now);
    lpf.Q.setValueAtTime(1.0, now);
    lpf.connect(this.masterGain);

    const triggerPulse = (
      offset: number,
      startFreq: number,
      endFreq: number,
      decaySec: number,
      peakVol: number
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(startFreq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + offset + 0.04);

      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.linearRampToValueAtTime(peakVol, now + offset + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + decaySec);

      osc.connect(gain);
      gain.connect(lpf);
      osc.start(now + offset);
      osc.stop(now + offset + decaySec + 0.02);
    };

    // Lub (55Hz) -> 240ms後に Dub (50Hz)
    triggerPulse(0, 80, 55, 0.11, lubVol);
    triggerPulse(0.24, 70, 50, 0.09, dubVol);
  }

  playMetronomeClick(accent = false, bpm = 80): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    // 140 BPM 超からピッチを段階的に引き上げて緊迫感を演出
    const pitchBoost = bpm > 140 ? Math.min(450, (bpm - 140) * 2.8) : 0;
    osc.frequency.setValueAtTime((accent ? 1050 : 720) + pitchBoost, now);

    gain.gain.setValueAtTime(accent ? 0.15 : 0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playCountdownBeep(urgent = false): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(urgent ? 880 : 620, now);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playAlert(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.linearRampToValueAtTime(140, now + 0.25);

    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  /** トランス音響開始（バイノーラル / アイソクロニック + ピンクノイズ） */
  startDrone(band: TranceBand = 'deepening'): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || ctx.state !== 'running' || this.tranceActive) {
      return;
    }

    const now = ctx.currentTime;
    const diffHz = band === 'induction' ? 10 : band === 'emergence' ? 14 : 6;
    this.tranceActive = true;

    // 1. ピンクノイズ層 (Gain 0.13)
    const buffer = this.getOrCreatePinkNoiseBuffer(ctx);
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = buffer;
    noiseSrc.loop = true;

    const hpf = ctx.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.setValueAtTime(30, now);

    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(900, now);
    lpf.Q.setValueAtTime(0.707, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, now);
    nGain.gain.setTargetAtTime(0.13, now, 0.25);

    noiseSrc.connect(hpf);
    hpf.connect(lpf);
    lpf.connect(nGain);
    nGain.connect(this.masterGain);
    noiseSrc.start(now);

    this.noiseSource = noiseSrc;
    this.noiseGain = nGain;

    // 2. バイノーラル / アイソクロニック層 (Gain 0.08)
    const tGain = ctx.createGain();
    tGain.gain.setValueAtTime(0.0001, now);
    tGain.gain.setTargetAtTime(0.08, now, 0.3);
    tGain.connect(this.masterGain);
    this.tranceGain = tGain;

    if (this.outputMode === 'headphone') {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const panL = ctx.createStereoPanner();
      const panR = ctx.createStereoPanner();
      panL.pan.setValueAtTime(-1, now);
      panR.pan.setValueAtTime(1, now);

      osc1.type = 'sine';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(200, now);
      osc2.frequency.setValueAtTime(200 + diffHz, now);

      osc1.connect(panL);
      osc2.connect(panR);
      panL.connect(tGain);
      panR.connect(tGain);

      osc1.start(now);
      osc2.start(now);
      this.oscL = osc1;
      this.oscR = osc2;
    } else {
      // スピーカー向けアイソクロニック変調
      const carrier = ctx.createOscillator();
      carrier.type = 'sine';
      carrier.frequency.setValueAtTime(220, now);

      const modGain = ctx.createGain();
      modGain.gain.setValueAtTime(0.5, now);

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(diffHz, now);

      const lfoAmp = ctx.createGain();
      lfoAmp.gain.setValueAtTime(0.45, now);

      lfo.connect(lfoAmp);
      lfoAmp.connect(modGain.gain);

      carrier.connect(modGain);
      modGain.connect(tGain);

      carrier.start(now);
      lfo.start(now);
      this.oscL = carrier;
      this.isoLfo = lfo;
      this.isoLfoGain = lfoAmp;
    }
  }

  /** フェーズ間の周波数連続スイープ */
  sweepTranceBand(band: TranceBand): void {
    if (!this.ctx || !this.tranceActive) return;
    const now = this.ctx.currentTime;
    const diffHz = band === 'induction' ? 10 : band === 'emergence' ? 14 : 6;
    if (this.outputMode === 'headphone' && this.oscR) {
      this.oscR.frequency.linearRampToValueAtTime(200 + diffHz, now + 1.5);
    } else if (this.isoLfo) {
      this.isoLfo.frequency.linearRampToValueAtTime(diffHz, now + 1.5);
    }
  }

  stopDrone(): void {
    if (!this.ctx || !this.tranceActive) {
      this.tranceActive = false;
      return;
    }
    const now = this.ctx.currentTime;
    this.tranceActive = false;

    try {
      this.tranceGain?.gain.setTargetAtTime(0.0001, now, 0.015);
      this.noiseGain?.gain.setTargetAtTime(0.0001, now, 0.015);
      const stopAt = now + 0.12;
      this.oscL?.stop(stopAt);
      this.oscR?.stop(stopAt);
      this.isoLfo?.stop(stopAt);
      this.noiseSource?.stop(stopAt);
    } catch {
      // ignore
    }

    this.oscL = null;
    this.oscR = null;
    this.tranceGain = null;
    this.isoLfo = null;
    this.isoLfoGain = null;
    this.noiseSource = null;
    this.noiseGain = null;
  }

  /** パチンコ脳汁系SE（キュイン / 激アツリーチ / プチュン裏切り / 監視サイレン / 解放ファンファーレ） */
  playPachinkoSe(kind: 'kyuin' | 'reach' | 'fakeout' | 'siren' | 'fanfare'): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    if (kind === 'fanfare') {
      // フィニッシュ解放レインボーファンファーレ（華やかな上昇コード＋キラメキベル）
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
      notes.forEach((freq, idx) => {
        const t = now + idx * 0.08;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx >= 3 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.14, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
        osc.connect(g);
        g.connect(this.masterGain!);
        osc.start(t);
        osc.stop(t + 1.15);
      });
      return;
    }

    if (kind === 'kyuin') {
      // パチンコ一発告知「キュイーーーーン！」（鋭い上昇スイープ＋金属ベル倍音）
      const sweep = ctx.createOscillator();
      const sGain = ctx.createGain();
      sweep.type = 'sawtooth';
      sweep.frequency.setValueAtTime(740, now);
      sweep.frequency.exponentialRampToValueAtTime(2960, now + 0.14);
      sweep.frequency.setValueAtTime(2637, now + 0.15);
      sGain.gain.setValueAtTime(0.001, now);
      sGain.gain.linearRampToValueAtTime(0.18, now + 0.03);
      sGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
      sweep.connect(sGain);
      sGain.connect(this.masterGain);
      sweep.start(now);
      sweep.stop(now + 0.58);

      [1760, 2637, 3520].forEach((freq, i) => {
        const bell = ctx.createOscillator();
        const bGain = ctx.createGain();
        bell.type = 'sine';
        bell.frequency.setValueAtTime(freq, now + 0.12);
        bGain.gain.setValueAtTime(0.0001, now + 0.12);
        bGain.gain.linearRampToValueAtTime(0.12 / (i + 1), now + 0.14);
        bGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);
        bell.connect(bGain);
        bGain.connect(this.masterGain!);
        bell.start(now + 0.12);
        bell.stop(now + 0.98);
      });
      return;
    }

    if (kind === 'reach') {
      // 激アツ・擬似連突入音（重低音ドーン＋上昇アルペジオ）
      const bass = ctx.createOscillator();
      const bGain = ctx.createGain();
      bass.type = 'triangle';
      bass.frequency.setValueAtTime(140, now);
      bass.frequency.exponentialRampToValueAtTime(42, now + 0.32);
      bGain.gain.setValueAtTime(0.28, now);
      bGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
      bass.connect(bGain);
      bGain.connect(this.masterGain);
      bass.start(now);
      bass.stop(now + 0.38);

      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, idx) => {
        const t = now + idx * 0.07;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.08, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
        osc.connect(g);
        g.connect(this.masterGain!);
        osc.start(t);
        osc.stop(t + 0.2);
      });
      return;
    }

    if (kind === 'fakeout') {
      // プチュン暗転→突き落とし下降音＋煽り高音
      const drop = ctx.createOscillator();
      const dGain = ctx.createGain();
      drop.type = 'sawtooth';
      drop.frequency.setValueAtTime(980, now);
      drop.frequency.exponentialRampToValueAtTime(95, now + 0.38);
      dGain.gain.setValueAtTime(0.18, now);
      dGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      drop.connect(dGain);
      dGain.connect(this.masterGain);
      drop.start(now);
      drop.stop(now + 0.45);

      [880, 622.25].forEach((freq, i) => {
        const t = now + 0.28 + i * 0.12;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.14, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
        osc.connect(g);
        g.connect(this.masterGain!);
        osc.start(t);
        osc.stop(t + 0.25);
      });
      return;
    }

    // siren: サボり監視ペナルティ・警告サイレン
    [0, 0.14, 0.28].forEach((offset) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(1180, t);
      osc.frequency.setValueAtTime(880, t + 0.06);
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.13);
    });
  }
}

export const soundEngine = new HypnoSoundEngine();
