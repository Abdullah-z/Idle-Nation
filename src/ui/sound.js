// Tiny WebAudio blips. No files needed. Off until the player turns it on.
let ctx = null, last = 0;
export function playSound(kind, on) {
  if (!on) return;
  try {
    const now = Date.now(); if (now - last < 350) return; last = now;
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const seq = { good: [[660, 0], [880, 0.09]], bad: [[220, 0], [165, 0.12]], warn: [[440, 0], [440, 0.1]], done: [[523, 0], [659, 0.08], [784, 0.16]], war: [[110, 0], [110, 0.25], [110, 0.5]] }[kind] || [[500, 0]];
    for (const [f, t] of seq) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = kind === 'bad' || kind === 'war' ? 'sawtooth' : 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.2);
      o.connect(g); g.connect(ctx.destination); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.22);
    }
  } catch { /* ignore */ }
}
