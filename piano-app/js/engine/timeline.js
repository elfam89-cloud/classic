// 곡 데이터를 "언제 어떤 음을 쳐야 하는지"의 시간표로 바꾼다.

import { parseMeasure } from './notation.js';

/** 한 마디가 4분음표 몇 개 길이인지 */
export function beatsPerMeasure(piece) {
  return piece.time[0] * (4 / piece.time[1]);
}

/**
 * @returns {{
 *   measures: Array<{rh: object[]|null, lh: object[]|null}>,
 *   events: Array<{beat: number, measure: number, notes: object[]}>,
 *   totalBeats: number, beatsPerMeasure: number, measureCount: number
 * }}
 */
export function buildTimeline(piece) {
  const perMeasure = beatsPerMeasure(piece);
  const measureCount = (piece.rh || piece.lh).length;
  const measures = [];
  const byBeat = new Map();

  for (let m = 0; m < measureCount; m++) {
    const entry = { rh: null, lh: null };
    for (const hand of ['rh', 'lh']) {
      const source = piece[hand];
      if (!source) continue;
      const notes = parseMeasure(source[m]);
      const sum = notes.reduce((total, n) => total + n.beats, 0);
      if (Math.abs(sum - perMeasure) > 1e-9) {
        throw new Error(`${piece.id} ${m + 1}마디(${hand}): 박의 합이 ${sum}이에요. ${perMeasure}이어야 해요.`);
      }
      let beat = m * perMeasure;
      notes.forEach((n, i) => {
        n.key = `${m}:${hand}:${i}`;
        n.beat = beat;
        n.measure = m;
        n.hand = hand;
        if (!n.rest) {
          if (!byBeat.has(beat)) byBeat.set(beat, []);
          byBeat.get(beat).push(n);
        }
        beat += n.beats;
      });
      entry[hand] = notes;
    }
    measures.push(entry);
  }

  const events = [...byBeat.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([beat, notes]) => ({ beat, measure: notes[0].measure, notes }));

  return { measures, events, totalBeats: measureCount * perMeasure, beatsPerMeasure: perMeasure, measureCount };
}

/**
 * 연습할 손을 고른다.
 * targets = 사용자가 쳐야 하는 음들, others = 앱이 대신 쳐 주는 반대 손 음들
 * @param {'both'|'rh'|'lh'} hands
 */
export function selectHands(timeline, hands) {
  const mine = (n) => hands === 'both' || n.hand === hands;
  const targets = [];
  const others = [];
  for (const event of timeline.events) {
    const notes = event.notes.filter(mine);
    others.push(...event.notes.filter((n) => !mine(n)));
    if (notes.length) targets.push({ beat: event.beat, measure: event.measure, notes });
  }
  return { targets, others };
}

/** 목표 하나에서 눌러야 하는 건반(MIDI 번호) 전부 */
export function targetPitches(target) {
  return target.notes.flatMap((n) => n.pitches);
}
