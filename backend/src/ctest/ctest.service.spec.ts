import { describe, it, expect } from 'vitest';
import {
  buildSafeSegments,
  calculateGermanGrade,
  normalizeGermanAnswer,
  obfuscatePayload,
} from './utils/ctest-crypto.util.js';

describe('C-Test crypto & grading utilities', () => {
  it('normalizes German answers including umlauts and eszett', () => {
    expect(normalizeGermanAnswer('  Ärger ')).toBe('aerger');
    expect(normalizeGermanAnswer('aerger')).toBe('aerger');
    expect(normalizeGermanAnswer('Straße')).toBe('strasse');
    expect(normalizeGermanAnswer('STRASSE')).toBe('strasse');
    expect(normalizeGermanAnswer('Übung')).toBe('uebung');
    expect(normalizeGermanAnswer('Österreich')).toBe('oesterreich');
  });

  it('calculates German Studienkolleg grades accurately', () => {
    expect(calculateGermanGrade(100, 60)).toBe(1.0);
    expect(calculateGermanGrade(95, 60)).toBe(1.0);
    expect(calculateGermanGrade(60, 60)).toBe(4.0);
    expect(calculateGermanGrade(55, 60)).toBe(4.3);
    expect(calculateGermanGrade(30, 60)).toBe(5.0);
  });

  it('builds safe segments without leaking answers or full words', () => {
    const segments = buildSafeSegments('Der Sommer in {{1}} ist {{2}}.', [
      { order: 1, prefix: 'Mai', answer: 'nz', word: 'Mainz' },
      { order: 2, prefix: 'sch', answer: 'ön', word: 'schön' },
    ]);

    expect(segments).toHaveLength(5);
    const serialized = JSON.stringify(segments);
    expect(serialized).not.toContain('Mainz');
    expect(serialized).not.toContain('"answer"');
    expect(serialized).not.toContain('"word"');
    expect(segments[1]).toEqual({
      type: 'gap',
      order: 1,
      prefix: 'Mai',
      hintLength: 2,
    });
  });

  it('obfuscates payload so plaintext German text is not exposed in transit', () => {
    const sample = [{ label: 'Text 1', text: 'Universität Heidelberg Aufnahmetest' }];
    const { nonce, payload } = obfuscatePayload(sample);

    expect(nonce.length).toBeGreaterThanOrEqual(16);
    expect(payload).not.toContain('Heidelberg');
    expect(payload).not.toContain('Aufnahmetest');

    // Decode round-trip
    const keyBytes = Buffer.from(nonce, 'utf8');
    const encBytes = Buffer.from(payload, 'base64');
    const decBytes = Buffer.allocUnsafe(encBytes.length);
    for (let i = 0; i < encBytes.length; i++) {
      decBytes[i] = encBytes[i] ^ keyBytes[i % keyBytes.length];
    }
    expect(JSON.parse(decBytes.toString('utf8'))).toEqual(sample);
  });
});
