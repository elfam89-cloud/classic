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

/**
 * 정해진 마디만 잘라낸다(어려운 마디만 다시 연습할 때). 잘라낸 첫 마디가 0박이 된다.
 * @param {{targets: object[], others: object[]}} selection
 * @param {{from: number, to: number}|null} range 마디 번호(0부터), 양 끝 포함
 */
export function cutRange(timeline, selection, range) {
  const from = range ? range.from : 0;
  const to = range ? range.to : timeline.measureCount - 1;
  const start = from * timeline.beatsPerMeasure;
  const inside = (n) => n.measure >= from && n.measure <= to;
  return {
    targets: selection.targets.filter(inside).map((t) => ({ ...t, beat: t.beat - start })),
    others: selection.others.filter(inside).map((n) => ({ ...n, beat: n.beat - start })),
    firstMeasure: from,
    measureCount: to - from + 1,
    totalBeats: (to - from + 1) * timeline.beatsPerMeasure,
  };
}

/**
 * 건반마다 어느 손가락으로 치는지. 악보에는 처음 나올 때만 번호가 적혀 있으므로, 같은 손의 같은 음은 앞의 번호를 이어받는다.
 * @returns {Map<string, string>} 음표 key → 손가락 번호
 */
export function fingerMap(timeline) {
  const last = new Map();
  const fingers = new Map();
  for (const event of timeline.events) {
    for (const n of event.notes) {
      const place = `${n.hand}:${n.pitches.join('+')}`;
      if (n.finger) last.set(place, n.finger);
      if (last.has(place)) fingers.set(n.key, last.get(place));
    }
  }
  return fingers;
}

/** 목표 하나에서 눌러야 하는 건반(MIDI 번호) 전부 */
export function targetPitches(target) {
  return target.notes.flatMap((n) => n.pitches);
}
