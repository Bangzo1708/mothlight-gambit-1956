// audio.js — tiny WebAudio chimes, synthesized live. No audio files,
// no network. Every sound is a few oscillators with a soft envelope.
"use strict";

let audioContext = null;

function ensureAudio() {
  if (!audioContext) {
    const Factory = window.AudioContext || window.webkitAudioContext;
    if (Factory) audioContext = new Factory();
  }
  if (audioContext && audioContext.state === "suspended") audioContext.resume();
  return audioContext;
}

function playTone(freq, seconds, type, gain, slideTo) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  const now = ctx.currentTime;
  osc.type = type || "sine";
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
  amp.gain.setValueAtTime(gain || 0.08, now);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  osc.connect(amp).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + seconds + 0.02);
}

const Sound = {
  deal()    { playTone(520, 0.09, "triangle", 0.05, 760); },
  play()    { playTone(660, 0.12, "triangle", 0.07, 990); },
  counter() { playTone(880, 0.16, "square", 0.045, 1320); setTimeout(() => playTone(1320, 0.2, "triangle", 0.07), 70); },
  hit()     { playTone(180, 0.18, "sawtooth", 0.07, 90); },
  guard()   { playTone(330, 0.14, "sine", 0.07, 440); },
  heal()    { playTone(523, 0.22, "sine", 0.06, 784); },
  hurt()    { playTone(220, 0.22, "sawtooth", 0.08, 110); },
  charge()  { playTone(140, 0.4, "sawtooth", 0.05, 420); },
  win()     { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => playTone(f, 0.35, "triangle", 0.08), i * 130)); },
  lose()    { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => playTone(f, 0.4, "triangle", 0.08), i * 160)); },
};
