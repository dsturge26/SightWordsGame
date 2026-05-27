let audioCtx = null;
let voices = [];
let soundEnabled = true;

function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  speechSynthesis.cancel();
  const warmup = new SpeechSynthesisUtterance('');
  speechSynthesis.speak(warmup);
  loadVoices();
}

function loadVoices() {
  voices = speechSynthesis.getVoices();
  if (voices.length === 0) {
    speechSynthesis.onvoiceschanged = () => {
      voices = speechSynthesis.getVoices();
    };
  }
}

function getVoice() {
  if (voices.length === 0) voices = speechSynthesis.getVoices();
  const preferred = ['Google US English', 'Samantha', 'Karen', 'Moira'];
  for (const name of preferred) {
    const v = voices.find(v => v.name.includes(name));
    if (v) return v;
  }
  const english = voices.find(v => v.lang && v.lang.startsWith('en'));
  return english || voices[0] || null;
}

function speak(word, rate = 0.85, pitch = 1.1) {
  return new Promise(resolve => {
    if (!soundEnabled) { resolve(); return; }
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(word);
    utterance.rate = rate;
    utterance.pitch = pitch;
    const voice = getVoice();
    if (voice) utterance.voice = voice;
    utterance.onend = resolve;
    utterance.onerror = resolve;
    speechSynthesis.speak(utterance);
  });
}

function speakInstruction(text) {
  return speak(text, 0.95, 1.05);
}

function speakSentence(text) {
  return speak(text, 0.9, 1.0);
}

function playTone(freq, duration, type = 'sine', gain = 0.3) {
  if (!audioCtx || !soundEnabled) return;
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  g.gain.setValueAtTime(gain, audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);
  osc.connect(g);
  g.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

function playCorrectSound() {
  if (!audioCtx || !soundEnabled) return;
  playTone(523, 0.15, 'sine', 0.25);
  setTimeout(() => playTone(659, 0.15, 'sine', 0.25), 120);
  setTimeout(() => playTone(784, 0.2, 'sine', 0.25), 240);
}

function playWrongSound() {
  if (!audioCtx || !soundEnabled) return;
  playTone(200, 0.25, 'sine', 0.15);
}

function playPopSound() {
  if (!audioCtx || !soundEnabled) return;
  const bufferSize = audioCtx.sampleRate * 0.05;
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
  }
  const source = audioCtx.createBufferSource();
  source.buffer = buffer;
  const filter = audioCtx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1000;
  const g = audioCtx.createGain();
  g.gain.setValueAtTime(0.3, audioCtx.currentTime);
  source.connect(filter);
  filter.connect(g);
  g.connect(audioCtx.destination);
  source.start();
}

function playStarSound() {
  if (!audioCtx || !soundEnabled) return;
  playTone(523, 0.08, 'sine', 0.2);
  setTimeout(() => playTone(659, 0.08, 'sine', 0.2), 70);
  setTimeout(() => playTone(784, 0.08, 'sine', 0.2), 140);
  setTimeout(() => playTone(1047, 0.15, 'sine', 0.2), 210);
}

function playLevelUpSound() {
  if (!audioCtx || !soundEnabled) return;
  const notes = [523, 587, 659, 784, 880, 1047];
  notes.forEach((freq, i) => {
    setTimeout(() => playTone(freq, 0.12, 'sine', 0.2), i * 80);
  });
}

function toggleSound() {
  soundEnabled = !soundEnabled;
  if (!soundEnabled) speechSynthesis.cancel();
  return soundEnabled;
}
