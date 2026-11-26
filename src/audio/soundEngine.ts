import { UserSettings } from '../types/chess';

export function computeEffectiveGain(options: {
  muted: boolean;
  quietMode: boolean;
  masterVolume: number;
  channelVolume: number;
  channelEnabled?: boolean;
}): number {
  if (options.muted || options.quietMode) return 0;
  if (options.channelEnabled === false) return 0;
  const m = Math.max(0, Math.min(1, options.masterVolume));
  const c = Math.max(0, Math.min(1, options.channelVolume));
  return m * c;
}

class OfflineSoundEngine {
  private ctx: AudioContext | null = null;
  private musicTimer: number | null = null;
  private settings: Pick<
    UserSettings,
    'masterVolume' | 'musicVolume' | 'sfxVolume' | 'muted' | 'musicEnabled' | 'quietMode'
  > = {
    masterVolume: 0.7,
    musicVolume: 0.35,
    sfxVolume: 0.75,
    muted: false,
    musicEnabled: false,
    quietMode: false,
  };
  private chordStep = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public updateSettings(s: UserSettings): void {
    const prevMusicActive =
      !this.settings.muted && !this.settings.quietMode && this.settings.musicEnabled;
    this.settings = {
      masterVolume: s.masterVolume,
      musicVolume: s.musicVolume,
      sfxVolume: s.sfxVolume,
      muted: s.muted,
      musicEnabled: s.musicEnabled,
      quietMode: Boolean(s.quietMode),
    };
    const nextMusicActive =
      !this.settings.muted && !this.settings.quietMode && this.settings.musicEnabled;
    if (!nextMusicActive) {
      this.stopMusic();
    } else if (!prevMusicActive && nextMusicActive) {
      this.startMusic();
    }
  }

  private getSfxGain(): number {
    return computeEffectiveGain({
      muted: this.settings.muted,
      quietMode: Boolean(this.settings.quietMode),
      masterVolume: this.settings.masterVolume,
      channelVolume: this.settings.sfxVolume,
      channelEnabled: true,
    });
  }

  private getMusicGain(): number {
    return computeEffectiveGain({
      muted: this.settings.muted,
      quietMode: Boolean(this.settings.quietMode),
      masterVolume: this.settings.masterVolume,
      channelVolume: this.settings.musicVolume,
      channelEnabled: this.settings.musicEnabled,
    });
  }

  public playMove(): void {
    const vol = this.getSfxGain();
    if (vol <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.065);
    gain.gain.setValueAtTime(0.18 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  public playCapture(): void {
    const vol = this.getSfxGain();
    if (vol <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.09);
    gain.gain.setValueAtTime(0.22 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playCheck(): void {
    const vol = this.getSfxGain();
    if (vol <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    [523.25, 659.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.05);
      gain.gain.setValueAtTime(0.14 * vol, now + idx * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.05 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.05);
      osc.stop(now + idx * 0.05 + 0.23);
    });
  }

  public playCheckmate(): void {
    const vol = this.getSfxGain();
    if (vol <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    [261.63, 329.63, 392.0, 523.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.07);
      gain.gain.setValueAtTime(0.16 * vol, now + idx * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.5);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.52);
    });
  }

  public playVictoryFanfare(): void {
    const vol = this.getSfxGain();
    if (vol <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    [392.0, 493.88, 587.33, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.16 * vol, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.68);
    });
  }

  public playNotification(): void {
    const vol = this.getSfxGain();
    if (vol <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.08);
    gain.gain.setValueAtTime(0.1 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public startMusic(): void {
    if (typeof window === 'undefined') return;
    if (this.musicTimer !== null) return;

    const chords = [
      [220.0, 261.63, 329.63], // Am
      [174.61, 220.0, 261.63], // F
      [196.0, 246.94, 293.66], // G
      [164.81, 196.0, 246.94], // Em
    ];

    const playAmbientPhrase = () => {
      const vol = this.getMusicGain();
      if (vol <= 0.01) return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const chord = chords[this.chordStep % chords.length];
      this.chordStep++;
      const now = ctx.currentTime;

      chord.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.25);
        gain.gain.setValueAtTime(0.0001, now + idx * 0.25);
        gain.gain.linearRampToValueAtTime(0.045 * vol, now + idx * 0.25 + 0.6);
        gain.gain.exponentialRampToValueAtTime(0.0005, now + idx * 0.25 + 3.4);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.25);
        osc.stop(now + idx * 0.25 + 3.5);
      });
    };

    playAmbientPhrase();
    this.musicTimer = window.setInterval(playAmbientPhrase, 3600);
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

export const soundEngine = new OfflineSoundEngine();
