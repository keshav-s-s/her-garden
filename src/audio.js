/**
 * Dreamy Romantic Audio Engine
 *
 * - Automatically checks if `public/music.mp3` exists and plays it with live FFT beat detection.
 * - Otherwise synthesizes a lush, ethereal ambient pad + harp bell progression via Web Audio API
 *   with a musical beat pulse that drives the flower ripples and butterfly vortex.
 */

export class GardenAudio {
  constructor(musicPath) {
    this.musicPath = musicPath;
    this.ctx = null;
    this.masterGain = null;
    this.analyser = null;
    this.freqData = null;
    this.audioEl = null;
    this.muted = false;
    this.started = false;
    this.useCustomTrack = false;
    this.synthTimer = null;
    this.startTime = 0;
    this.beatLevel = 0;
  }

  async _checkCustomAudio() {
    if (!this.musicPath) return false;
    try {
      const res = await fetch(this.musicPath, { method: 'HEAD' });
      const ct = res.headers.get('content-type') || '';
      return res.ok && ct.startsWith('audio/');
    } catch {
      return false;
    }
  }

  async start() {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(0.001, this.ctx.currentTime);
    this.masterGain.gain.exponentialRampToValueAtTime(
      this.muted ? 0.0001 : 0.42,
      this.ctx.currentTime + 1.4
    );
    this.masterGain.connect(this.ctx.destination);

    this.started = true;
    this.startTime = this.ctx.currentTime;

    this.useCustomTrack = await this._checkCustomAudio();
    if (this.useCustomTrack) {
      this._startCustomTrack();
    } else {
      this._startDreamySynth();
    }
  }

  _startCustomTrack() {
    this.audioEl = new Audio(this.musicPath);
    this.audioEl.loop = true;
    this.audioEl.crossOrigin = 'anonymous';

    const source = this.ctx.createMediaElementSource(this.audioEl);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

    source.connect(this.analyser);
    this.analyser.connect(this.masterGain);
    this.audioEl.play().catch(() => {});
  }

  _startDreamySynth() {
    // Warm Fmaj7 -> Dm9 -> Bbmaj7 -> C6 progression
    const chords = [
      [174.61, 220.0, 261.63, 329.63, 392.0], // Fmaj9
      [146.83, 220.0, 261.63, 329.63, 440.0], // Dm9
      [116.54, 174.61, 220.0, 293.66, 349.23], // Bbmaj7
      [130.81, 196.0, 261.63, 329.63, 440.0], // C6
    ];

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1350;
    filter.Q.value = 0.7;
    filter.connect(this.masterGain);

    let step = 0;

    const triggerChord = () => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const chord = chords[step % chords.length];

      // Lush slow pad
      chord.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        osc.detune.setValueAtTime((idx - 2) * 4.5, now);

        const peak = idx === 0 ? 0.14 : 0.055;
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(peak, now + 1.35);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 4.4);

        osc.connect(gain);
        gain.connect(filter);
        osc.start(now);
        osc.stop(now + 4.6);
      });

      // Delicate twinkling bell/harp arpeggio
      chord.forEach((freq, idx) => {
        const t = now + idx * 0.42 + 0.15;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq * 2, t);

        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.048, t + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0005, t + 1.9);

        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 2.0);
      });

      step++;
    };

    triggerChord();
    this.synthTimer = window.setInterval(triggerChord, 3800);
  }

  restart() {
    if (this.audioEl) {
      this.audioEl.currentTime = 0;
      this.audioEl.play().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.muted ? 0.0001 : 0.42, now, 0.08);
    }
    return this.muted;
  }

  /** Returns normalized beat energy [0..1] for ripple & glow reactivity */
  getBeat(elapsedSec) {
    if (this.analyser && this.freqData) {
      this.analyser.getByteFrequencyData(this.freqData);
      let sum = 0;
      for (let i = 0; i < 14; i++) sum += this.freqData[i];
      const raw = sum / (14 * 255);
      this.beatLevel = this.beatLevel * 0.82 + raw * 0.18;
      return this.beatLevel;
    }
    // Musical synthetic pulse (~94 BPM gentle swell)
    const pulse = Math.pow(0.5 + 0.5 * Math.sin(elapsedSec * 3.15), 4.0);
    return pulse * 0.72;
  }
}
