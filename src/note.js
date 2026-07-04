import { freqToMidi, midiToNoteName } from '@tonaljs/midi';

export const MIN_PIANO_MIDI = 21;
export const MAX_PIANO_MIDI = 108;

export function analyzeFrequency(frequency) {
  if (!Number.isFinite(frequency) || frequency <= 0) return null;

  const exactMidi = freqToMidi(frequency);
  const nearestMidi = Math.round(exactMidi);
  const cents = Math.round((exactMidi - nearestMidi) * 100);
  const inPianoRange = nearestMidi >= MIN_PIANO_MIDI && nearestMidi <= MAX_PIANO_MIDI;

  return {
    frequency,
    exactMidi,
    midi: nearestMidi,
    note: midiToNoteName(nearestMidi, { sharps: true }),
    cents,
    inTune: Math.abs(cents) <= 8,
    inPianoRange,
  };
}

export function noteNameToVexflowKey(noteName) {
  const match = /^([A-G])([#b]?)(-?\d+)$/.exec(noteName);
  if (!match) return 'c/4';

  const [, letter, accidental, octave] = match;
  return `${letter.toLowerCase()}${accidental}/${octave}`;
}

export function centsLabel(cents) {
  if (cents === 0) return 'perfectly in tune';
  return `${Math.abs(cents)} cents ${cents > 0 ? 'sharp' : 'flat'}`;
}
