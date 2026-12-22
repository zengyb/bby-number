let audioCtx: AudioContext | null = null;

export type WoodSoundKind = 'snap' | 'rotate' | 'remove' | 'success' | 'warn';

export function playWoodSound(kind: WoodSoundKind, enabled: boolean): void {
  if (!enabled) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtx) audioCtx = new AudioCtx();
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    const now = audioCtx.currentTime;

    const playTone = (freq: number, start: number, dur: number, vol: number) => {
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(Math.max(80, freq * 0.45), start + dur);
      gain.gain.setValueAtTime(vol, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.01);
    };

    if (kind === 'snap') {
      playTone(290, now, 0.09, 0.22);
      playTone(460, now, 0.04, 0.08);
    } else if (kind === 'rotate') {
      playTone(380, now, 0.06, 0.14);
    } else if (kind === 'remove') {
      playTone(210, now, 0.08, 0.14);
    } else if (kind === 'warn') {
      playTone(170, now, 0.12, 0.14);
    } else if (kind === 'success') {
      playTone(392, now, 0.15, 0.18);
      playTone(494, now + 0.09, 0.15, 0.18);
      playTone(587, now + 0.18, 0.26, 0.2);
    }
  } catch {
    // Ignore restricted audio environments
  }
}

export function copyTextSafe(text: string): boolean {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).catch(() => {});
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    ta.style.top = '-9999px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
