import assert from 'node:assert/strict';
import { analyzeFrequency, centsLabel, noteNameToVexflowKey } from '../src/note.js';

assert.equal(analyzeFrequency(440).note, 'A4');
assert.equal(analyzeFrequency(261.625565).note, 'C4');
assert.equal(analyzeFrequency(27.5).note, 'A0');
assert.equal(analyzeFrequency(4186.009).note, 'C8');
assert.equal(analyzeFrequency(10).inPianoRange, false);
assert.equal(noteNameToVexflowKey('C#4'), 'c#/4');
assert.equal(noteNameToVexflowKey('Bb3'), 'bb/3');
assert.equal(centsLabel(0), 'perfectly in tune');
assert.equal(centsLabel(12), '12 cents sharp');
assert.equal(centsLabel(-9), '9 cents flat');

console.log('note helper tests passed');
