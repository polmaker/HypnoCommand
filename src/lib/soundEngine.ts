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

  playMetronomeClick(accent = false): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 1050 : 720, now);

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
}

export const soundEngine = new HypnoSoundEngine();
