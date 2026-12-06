// Starward Survey — a tiny synthesized soundscape. No audio files: every
// sound is an oscillator shaped in code, started on the first key press or
// click (browsers will not let a page make noise before that).

let context = null;
let master = null;

function ensureContext() {
  if (context) {
    if (context.state === 'suspended') context.resume();
    return true;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return false;
  context = new AudioCtor();
  master = context.createGain();
  master.gain.value = 0.16;
  master.connect(context.destination);
  return true;
}

/** One shaped tone: frequency glides to `slideTo`, envelope in and out. */
function tone(freq, seconds, type = 'sine', volume = 1, slideTo = null, delay = 0) {
  if (!ensureContext()) return;
  const start = context.currentTime + delay;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
  osc.connect(gain).connect(master);
  osc.start(start);
  osc.stop(start + seconds + 0.05);
}

/** The scanner's rising ping while a scan runs. */
export function scanPing(progress) {
  tone(520 + progress * 640, 0.09, 'sine', 0.35);
}

/** A soft blip for a jump plotted or a depot purchase. */
export function uiBlip() {
  tone(340, 0.12, 'triangle', 0.5, 520);
}

/** The jump drive spooling up and letting go. */
export function jumpSound() {
  tone(120, 0.5, 'sawtooth', 0.3, 880);
  tone(1240, 0.3, 'sine', 0.25, 320, 0.32);
}

/** A small three-note chime when a discovery is catalogued. */
export function discoveryChime() {
  tone(659, 0.22, 'sine', 0.5);
  tone(880, 0.26, 'sine', 0.5, null, 0.09);
  tone(1318, 0.4, 'sine', 0.45, null, 0.18);
}

/** A low, kind warning for an empty tank or a refused action. */
export function warningBuzz() {
  tone(196, 0.25, 'square', 0.22, 147);
}
