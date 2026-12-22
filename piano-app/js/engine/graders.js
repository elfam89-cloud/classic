// 채점기. 화면과 소리에 의존하지 않는 순수 계산이라 자동 테스트로 검증한다.

import { targetPitches } from './timeline.js';

/** 박자 맞추기에서 이 점수 이상이면 단계 통과 */
export const PASS_SCORE = 80;

// ───────────────────────── 기다림 모드 ─────────────────────────
// 맞는 건반을 다 누를 때까지 다음 음으로 넘어가지 않는다. 박자는 보지 않는다.

export class WaitGrader {
  constructor(targets) {
    this.targets = targets;
    this.index = 0;
    this.results = targets.map(() => ({ status: 'pending', wrong: [] }));
    this.pending = new Set();
    this._load();
  }

  get done() {
    return this.index >= this.targets.length;
  }

  _load() {
    this.pending = new Set(this.done ? [] : targetPitches(this.targets[this.index]));
  }

  /** @returns {{type: 'complete'|'hit'|'wrong'|'ignored', index?: number, status?: string, target?: object, pitch?: number}} */
  noteOn(pitch) {
    if (this.done) return { type: 'ignored' };
    const index = this.index;
    const target = this.targets[index];

    if (this.pending.has(pitch)) {
      this.pending.delete(pitch);
      if (this.pending.size > 0) return { type: 'hit', index, target };
      const status = this.results[index].wrong.length ? 'corrected' : 'ok';
      this.results[index].status = status;
      this.index += 1;
      this._load();
      return { type: 'complete', index, status, target };
    }

    // 화음에서 이미 누른 음을 한 번 더 누른 경우는 틀린 것으로 세지 않는다.
    if (targetPitches(target).includes(pitch)) return { type: 'ignored', index };

    this.results[index].wrong.push(pitch);
    return { type: 'wrong', index, pitch, target };
  }
}

export function scoreWait(grader) {
  const noteCount = grader.targets.length;
  const counts = { ok: 0, corrected: 0, wrong: 0 };
  const errors = new Map();
  const bars = new Map();
  grader.results.forEach((r, i) => {
    tally(bars, grader.targets[i].measure, r.status === 'ok' ? 1 : r.status === 'corrected' ? 0.4 : 0);
    if (r.status === 'ok') counts.ok += 1;
    if (r.status === 'corrected') counts.corrected += 1;
    counts.wrong += r.wrong.length;
    if (r.wrong.length) bump(errors, grader.targets[i].measure, r.wrong.length);
  });
  const pitch = noteCount ? Math.round((100 * counts.ok) / noteCount) : 0;
  return { mode: 'wait', total: pitch, pitch, rhythm: null, counts, noteCount, worstMeasure: worst(bars, errors), measures: toMeasures(bars) };
}

// ───────────────────────── 박자 맞추기 ─────────────────────────
// 정해진 속도로 악보가 흐른다. 맞는 건반을 제때 눌렀는지 본다.

/** 판정 범위(초). 느린 곡일수록 '늦음/빠름'으로 인정하는 범위를 조금 넓힌다. */
export function timingWindows(beatSec) {
  return { perfect: 0.08, good: 0.16, max: Math.min(0.3, Math.max(0.2, beatSec * 0.4)) };
}

const RHYTHM_POINTS = { perfect: 1, good: 0.8, early: 0.5, late: 0.5, miss: 0 };

export class TempoGrader {
  /**
   * @param {Array} targets selectHands()의 targets
   * @param {{beatSec: number, beatsPerMeasure: number, measureCount: number, firstMeasure?: number}} options
   */
  constructor(targets, { beatSec, beatsPerMeasure, measureCount, firstMeasure = 0 }) {
    this.beatSec = beatSec;
    this.firstMeasure = firstMeasure;
    this.measureSec = beatSec * beatsPerMeasure;
    this.measureCount = measureCount;
    this.win = timingWindows(beatSec);
    this.items = [];
    for (const target of targets) {
      for (const note of target.notes) {
        for (const pitch of note.pitches) {
          this.items.push({
            pitch,
            time: target.beat * beatSec,
            key: note.key,
            measure: target.measure,
            status: 'pending',
            delta: null,
          });
        }
      }
    }
    this.extras = [];
  }

  /**
   * @param {number} pitch 누른 건반
   * @param {number} t 곡의 첫 박을 0으로 한 시각(초)
   */
  noteOn(pitch, t) {
    // 예비박 동안 미리 눌러 본 건반은 채점하지 않는다.
    if (t < -this.win.max) return { type: 'ignored' };

    let best = null;
    for (const item of this.items) {
      if (item.status !== 'pending' || item.pitch !== pitch) continue;
      const distance = Math.abs(t - item.time);
      if (distance <= this.win.max && (!best || distance < Math.abs(t - best.time))) best = item;
    }

    if (!best) {
      const measure = this.firstMeasure + Math.min(this.measureCount - 1, Math.max(0, Math.floor(t / this.measureSec)));
      this.extras.push({ pitch, time: t, measure });
      return { type: 'wrong', pitch };
    }

    best.delta = t - best.time;
    const distance = Math.abs(best.delta);
    best.status =
      distance <= this.win.perfect ? 'perfect' : distance <= this.win.good ? 'good' : best.delta < 0 ? 'early' : 'late';
    return { type: 'hit', item: best };
  }

  /** 시간이 지나도록 누르지 않은 음을 '놓침'으로 바꾸고, 새로 놓친 음들을 돌려준다. */
  advance(t) {
    const missed = [];
    for (const item of this.items) {
      if (item.status === 'pending' && t > item.time + this.win.max) {
        item.status = 'miss';
        missed.push(item);
      }
    }
    return missed;
  }

  /** 음표 하나(화음 포함)의 화면 표시 상태 */
  noteStatus(key) {
    let worstRank = -1;
    let result = null;
    for (const item of this.items) {
      if (item.key !== key) continue;
      if (item.status === 'pending') return null;
      const rank = item.status === 'miss' ? 2 : item.status === 'early' || item.status === 'late' ? 1 : 0;
      if (rank > worstRank) {
        worstRank = rank;
        result = rank === 2 ? 'miss' : rank === 1 ? 'off' : 'ok';
      }
    }
    return result;
  }

  get judged() {
    return this.items.filter((item) => item.status !== 'pending').length;
  }
}

export function scoreTempo(grader) {
  grader.advance(Infinity);
  const noteCount = grader.items.length;
  const counts = { perfect: 0, good: 0, early: 0, late: 0, miss: 0, wrong: grader.extras.length };
  const errors = new Map();
  const bars = new Map();
  const deltas = [];
  let rhythmSum = 0;

  for (const item of grader.items) {
    counts[item.status] += 1;
    rhythmSum += RHYTHM_POINTS[item.status];
    tally(bars, item.measure, RHYTHM_POINTS[item.status]);
    if (item.delta !== null) deltas.push(item.delta);
    if (item.status === 'miss') bump(errors, item.measure, 1);
    if (item.status === 'early' || item.status === 'late') bump(errors, item.measure, 0.5);
  }
  for (const extra of grader.extras) {
    bump(errors, extra.measure, 1);
    // 다른 건반을 누르면 그 마디에 빈 점수 반 개를 더해 정확도를 깎는다.
    if (bars.has(extra.measure)) bars.get(extra.measure).count += 0.5;
  }

  const hit = noteCount - counts.miss;
  // 다른 건반을 누른 횟수는 절반만큼 감점한다.
  const pitch = noteCount ? Math.round((100 * hit) / (noteCount + counts.wrong * 0.5)) : 0;
  const rhythm = noteCount ? Math.round((100 * rhythmSum) / noteCount) : 0;

  const half = Math.floor(deltas.length / 2);
  const drift = deltas.length >= 6 ? mean(deltas.slice(half)) - mean(deltas.slice(0, half)) : 0;

  return {
    mode: 'tempo',
    total: Math.round((pitch + rhythm) / 2),
    pitch,
    rhythm,
    counts,
    noteCount,
    worstMeasure: worst(bars, errors),
    measures: toMeasures(bars),
    meanDelta: deltas.length ? mean(deltas) : 0, // +면 늦게, -면 빠르게 누르는 편
    drift, // +면 뒤로 갈수록 느려짐, -면 빨라짐
  };
}

// ───────────────────────── 공통 ─────────────────────────

function bump(map, key, amount) {
  map.set(key, (map.get(key) || 0) + amount);
}

function tally(map, key, points) {
  const bar = map.get(key) || { sum: 0, count: 0 };
  bar.sum += points;
  bar.count += 1;
  map.set(key, bar);
}

/** 마디별 정확도(0~1). 칠 음이 없는 마디는 빠진다. */
function toMeasures(bars) {
  return [...bars.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([measure, { sum, count }]) => ({ measure, accuracy: count ? sum / count : 0 }));
}

function mean(values) {
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

/** 가장 많이 틀린 마디. 같으면 앞 마디. */
/** 정확도가 가장 낮은 마디. 코멘트와 결과 화면의 그래프가 같은 마디를 가리키도록 한 곳에서 정한다. */
function worst(bars, errors) {
  const low = toMeasures(bars).reduce((a, b) => (a && a.accuracy <= b.accuracy ? a : b), null);
  return low && low.accuracy < 1 ? { measure: low.measure, errors: errors.get(low.measure) || 0 } : null;
}
