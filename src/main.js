import { PitchDetector } from 'pitchy';
import { Accidental, Formatter, Renderer, Stave, StaveNote, Voice } from 'vexflow';
import { analyzeFrequency, centsLabel, noteNameToVexflowKey } from './note.js';
import './style.css';

const app = document.querySelector('#app');

app.innerHTML = `
  <section class="card">
    <div class="topline">Piano note listener</div>
    <h1 id="note">—</h1>
    <div id="staff" aria-label="Detected note on stave"></div>
    <p id="details">Tap Start, allow microphone access, then play one clear piano note.</p>
    <div class="meter" aria-label="Pitch confidence"><div id="confidence"></div></div>
    <button id="start">Start listening</button>
    <p class="hint">Works best with a single sustained note and the phone close to the piano. Microphone access requires HTTPS, or localhost while testing.</p>
  </section>
`;

const els = {
  note: document.querySelector('#note'),
  staff: document.querySelector('#staff'),
  details: document.querySelector('#details'),
  confidence: document.querySelector('#confidence'),
  start: document.querySelector('#start'),
};

let audioContext;
let analyser;
let source;
let detector;
let input;
let rafId;
let lastRenderedNote = null;

els.start.addEventListener('click', async () => {
  if (audioContext?.state === 'running') {
    stopListening();
    return;
  }

  try {
    await startListening();
  } catch (error) {
    els.details.textContent = error?.message || 'Could not start microphone.';
    els.start.textContent = 'Start listening';
  }
});

safeRenderStaff('C4');

async function startListening() {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
    },
  });

  audioContext = new AudioContext();
  analyser = audioContext.createAnalyser();
  analyser.fftSize = 4096;

  source = audioContext.createMediaStreamSource(stream);
  source.connect(analyser);

  input = new Float32Array(analyser.fftSize);
  detector = PitchDetector.forFloat32Array(input.length);
  detector.minVolumeDecibels = -35;
  detector.clarityThreshold = 0.86;

  els.start.textContent = 'Stop listening';
  els.details.textContent = 'Listening… play one piano note.';
  tick();
}

function stopListening() {
  cancelAnimationFrame(rafId);
  source?.mediaStream?.getTracks().forEach((track) => track.stop());
  audioContext?.close();
  audioContext = null;
  analyser = null;
  source = null;
  els.start.textContent = 'Start listening';
  els.details.textContent = 'Stopped.';
  els.confidence.style.width = '0%';
}

function tick() {
  analyser.getFloatTimeDomainData(input);
  const [frequency, clarity] = detector.findPitch(input, audioContext.sampleRate);

  els.confidence.style.width = `${Math.round(Math.max(0, Math.min(1, clarity)) * 100)}%`;

  const detected = clarity > 0.86 ? analyzeFrequency(frequency) : null;
  if (detected?.inPianoRange) {
    updateDetectedNote(detected, clarity);
  } else if (clarity <= 0.86) {
    els.details.textContent = 'Listening… play one clear sustained note.';
  } else {
    els.details.textContent = `Heard ${Math.round(frequency)} Hz, outside piano range.`;
  }

  rafId = requestAnimationFrame(tick);
}

function updateDetectedNote(detected, clarity) {
  els.note.textContent = detected.note;
  els.details.textContent = `${detected.frequency.toFixed(1)} Hz · ${centsLabel(detected.cents)} · ${Math.round(clarity * 100)}% confidence`;

  if (detected.note !== lastRenderedNote) {
    safeRenderStaff(detected.note);
    lastRenderedNote = detected.note;
  }
}

function safeRenderStaff(noteName) {
  try {
    renderStaff(noteName);
  } catch (error) {
    console.warn('Could not render stave with VexFlow:', error);
    renderFallbackStaff(noteName);
  }
}

function renderStaff(noteName) {
  els.staff.innerHTML = '';

  const width = Math.min(360, Math.max(280, els.staff.clientWidth || 320));
  const renderer = new Renderer(els.staff, Renderer.Backends.SVG);
  renderer.resize(width, 170);

  const context = renderer.getContext();
  const stave = new Stave(10, 40, width - 20);
  stave.addClef('treble');
  stave.setContext(context).draw();

  const key = noteNameToVexflowKey(noteName);
  const note = new StaveNote({ keys: [key], duration: '4', stemDirection: 1 });
  const accidental = key.match(/[a-g](#{1,2}|b{1,2})\//)?.[1];
  if (accidental) note.addModifier(new Accidental(accidental), 0);

  const voice = new Voice({ num_beats: 1, beat_value: 4 });
  voice.addTickables([note]);

  new Formatter().joinVoices([voice]).format([voice], width - 110);
  voice.draw(context, stave);
}

function renderFallbackStaff(noteName) {
  const midi = analyzeFrequency(noteToFrequencyApproximation(noteName))?.midi ?? 60;
  const y = Math.max(24, Math.min(116, 94 - (midi - 60) * 3.5));
  const ledgerLines = getLedgerLines(y);
  const width = Math.min(360, Math.max(280, els.staff.clientWidth || 320));
  const lines = [50, 62, 74, 86, 98];

  els.staff.innerHTML = `
    <svg viewBox="0 0 ${width} 150" role="img" aria-label="${noteName} on treble stave">
      <text x="32" y="91" font-size="62" font-family="serif">𝄞</text>
      ${lines.map((lineY) => `<line x1="20" x2="${width - 20}" y1="${lineY}" y2="${lineY}" stroke="#111827" stroke-width="1.2" />`).join('')}
      ${ledgerLines.map((lineY) => `<line x1="${width / 2 - 28}" x2="${width / 2 + 28}" y1="${lineY}" y2="${lineY}" stroke="#111827" stroke-width="1.2" />`).join('')}
      <ellipse cx="${width / 2}" cy="${y}" rx="14" ry="10" fill="#111827" transform="rotate(-18 ${width / 2} ${y})" />
      <line x1="${width / 2 + 12}" y1="${y - 2}" x2="${width / 2 + 12}" y2="${Math.max(22, y - 58)}" stroke="#111827" stroke-width="2" />
      <text x="${width / 2}" y="137" text-anchor="middle" font-size="18" font-weight="700" fill="#111827">${noteName}</text>
    </svg>
  `;
}

function noteToFrequencyApproximation(noteName) {
  const match = /^([A-G])(#?)(-?\d+)$/.exec(noteName);
  if (!match) return 261.63;
  const pitchClass = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 }[`${match[1]}${match[2]}`];
  const midi = (Number(match[3]) + 1) * 12 + pitchClass;
  return 440 * 2 ** ((midi - 69) / 12);
}

function getLedgerLines(y) {
  const lines = [];
  for (let line = 38; line >= y - 4; line -= 12) lines.push(line);
  for (let line = 110; line <= y + 4; line += 12) lines.push(line);
  return lines;
}
