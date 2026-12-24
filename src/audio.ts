import { LETTERS } from './engine';
import type { Language } from './i18n';

/** One well-separated pitch per letter, for when speech is unavailable. */
const PITCHES = [262, 330, 392, 523, 659, 784, 1047, 1319];
const PROBE_TIMEOUT = 1500;
const START_TIMEOUT = 1000;

export class Voice {
  muted = false;
  /** True once speech has failed or the player chose tones. */
  useTones = false;
  language: Language = 'en';

  private context: AudioContext | null = null;
  // Chrome can garbage-collect an utterance mid-speech unless it stays referenced.
  private current: SpeechSynthesisUtterance | null = null;
  private watchdog = 0;

  constructor() {
    // Asking once makes browsers start loading their voice list.
    if ('speechSynthesis' in window) speechSynthesis.getVoices();
  }

  /**
   * Call from a user gesture. Unlocks audio and checks that speech really starts,
   * so a session uses either letters or tones throughout.
   */
  async prepare(preferTones: boolean): Promise<void> {
    this.useTones = preferTones || !('speechSynthesis' in window);
    try {
      this.context ??= new AudioContext();
      void this.context.resume();
    } catch {
      /* no Web Audio: speech only */
    }
    if (this.useTones || this.muted) return;
    const ok = await new Promise<boolean>((resolve) => this.speak(this.language === 'fi' ? 'Valmis' : 'Ready', PROBE_TIMEOUT, resolve));
    if (!ok) this.useTones = true;
  }

  play(letter: number): void {
    if (this.muted) return;
    if (this.useTones) return this.tone(letter);
    // Lower case, because some engines read "C" as "capital C".
    this.speak(LETTERS[letter]!.toLowerCase(), START_TIMEOUT, (ok) => {
      if (ok) return;
      this.useTones = true;
      if (!this.muted) this.tone(letter);
    });
  }

  stop(): void {
    clearTimeout(this.watchdog);
    this.current = null;
    if ('speechSynthesis' in window && (speechSynthesis.speaking || speechSynthesis.pending)) speechSynthesis.cancel();
  }

  /** Prefers on-device voices, which start faster and work offline. */
  private findVoice(language: Language): SpeechSynthesisVoice | undefined {
    const voices = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith(language));
    return voices.find((v) => v.localService) ?? voices[0];
  }

  private speak(text: string, timeout: number, started: (ok: boolean) => void): void {
    this.stop();
    const utterance = new SpeechSynthesisUtterance(text);
    const voice = this.findVoice(this.language) ?? this.findVoice('en');
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang ?? (this.language === 'fi' ? 'fi-FI' : 'en-US');

    let settled = false;
    const settle = (ok: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(this.watchdog);
      started(ok);
    };
    utterance.onstart = () => settle(true);
    utterance.onend = () => settle(true);
    utterance.onerror = (e) => settle(e.error === 'canceled' || e.error === 'interrupted');
    this.current = utterance;
    speechSynthesis.speak(utterance);
    this.watchdog = window.setTimeout(() => {
      if (this.current === utterance) speechSynthesis.cancel();
      settle(false);
    }, timeout);
  }

  private tone(letter: number): void {
    const ctx = this.context;
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = PITCHES[letter]!;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.25, now + 0.015);
    gain.gain.setValueAtTime(0.25, now + 0.3);
    gain.gain.linearRampToValueAtTime(0, now + 0.45);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.5);
  }
}
