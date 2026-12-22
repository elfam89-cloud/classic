// 채점 로직 자동 테스트.  실행: piano-app 폴더에서  npm test
import test from 'node:test';
import assert from 'node:assert/strict';

import { existsSync } from 'node:fs';
import { PIECES, COURSES, coursePieces, describeStep } from '../js/data/pieces.js';
import { pitchToMidi, parseMeasure, midiToSolfege } from '../js/engine/notation.js';
import { buildTimeline, selectHands, cutRange, targetPitches } from '../js/engine/timeline.js';
import { WaitGrader, TempoGrader, scoreWait, scoreTempo, timingWindows, PASS_SCORE } from '../js/engine/graders.js';
import { coachNote } from '../js/engine/feedback.js';
import { dayKey, store } from '../js/store.js';

const piece = (id) => PIECES.find((p) => p.id === id);
const tempoGrader = (id, hands, beatSec = 0.6) => {
  const timeline = buildTimeline(piece(id));
  const { targets } = selectHands(timeline, hands);
  return new TempoGrader(targets, {
    beatSec,
    beatsPerMeasure: timeline.beatsPerMeasure,
    measureCount: timeline.measureCount,
  });
};

test('음 이름을 MIDI 번호로 바꾼다', () => {
  assert.equal(pitchToMidi('c4'), 60);
  assert.equal(pitchToMidi('a4'), 69);
  assert.equal(pitchToMidi('c3'), 48);
  assert.equal(pitchToMidi('f#4'), 66);
  assert.equal(pitchToMidi('bb3'), 58);
  assert.equal(midiToSolfege(60), '도');
  assert.equal(midiToSolfege(67), '솔');
});

test('마디 표기를 읽는다: 길이, 화음, 쉼표, 손가락 번호', () => {
  const notes = parseMeasure('c4/q:1 c3+e3/h r/8 d4/8');
  assert.deepEqual(notes.map((n) => n.beats), [1, 2, 0.5, 0.5]);
  assert.deepEqual(notes[1].pitches, [48, 52]);
  assert.equal(notes[0].finger, '1');
  assert.equal(notes[2].rest, true);
  assert.throws(() => parseMeasure('h4/q'));
  assert.throws(() => parseMeasure('c4/x'));
});

test('모든 샘플 곡: 마디마다 박의 합이 맞고 양손 마디 수가 같다', () => {
  for (const p of PIECES) {
    if (p.rh && p.lh) assert.equal(p.rh.length, p.lh.length, `${p.id} 양손 마디 수`);
    const timeline = buildTimeline(p); // 박의 합이 틀리면 여기서 오류가 난다
    assert.ok(timeline.events.length > 0, p.id);
    assert.equal(timeline.totalBeats, timeline.measureCount * 4, p.id);
  }
});

test('시간표: 같은 박의 양손 음이 한 묶음이 되고, 손을 고르면 나뉜다', () => {
  const timeline = buildTimeline(piece('ode'));
  assert.deepEqual(targetPitches(timeline.events[0]).sort(), [48, 64]);
  const rh = selectHands(timeline, 'rh');
  assert.equal(rh.targets.length, 30); // 오른손 음표 수
  assert.ok(rh.others.every((n) => n.hand === 'lh'));
  // 점4분음표 다음 8분음표는 3.5번째 박(마디 4의 1.5박)에 온다
  assert.ok(rh.targets.some((t) => t.beat === 13.5));
});

test('기다림 모드: 틀린 건반은 넘어가지 않고, 고쳐 치면 "고쳐서"로 남는다', () => {
  const timeline = buildTimeline(piece('warmup-rh'));
  const grader = new WaitGrader(selectHands(timeline, 'both').targets);

  assert.equal(grader.noteOn(62).type, 'wrong'); // 도 자리에 레
  assert.equal(grader.index, 0);
  assert.deepEqual(grader.noteOn(60), { type: 'complete', index: 0, status: 'corrected', target: grader.targets[0] });
  assert.equal(grader.noteOn(62).status, 'ok');

  for (const t of grader.targets.slice(2)) for (const p of targetPitches(t)) grader.noteOn(p);
  assert.equal(grader.done, true);

  const score = scoreWait(grader);
  assert.equal(score.noteCount, 17);
  assert.deepEqual(score.counts, { ok: 16, corrected: 1, wrong: 1 });
  assert.equal(score.pitch, 94);
  assert.deepEqual(score.worstMeasure, { measure: 0, errors: 1 });
});

test('기다림 모드: 양손은 두 건반을 다 눌러야 넘어간다', () => {
  const timeline = buildTimeline(piece('warmup-both'));
  const grader = new WaitGrader(selectHands(timeline, 'both').targets);
  assert.equal(grader.noteOn(60).type, 'hit');
  assert.equal(grader.noteOn(60).type, 'ignored'); // 이미 누른 음
  assert.equal(grader.noteOn(48).type, 'complete');
});

test('박자 맞추기: 완벽하게 치면 100점', () => {
  const grader = tempoGrader('ode', 'both');
  for (const item of [...grader.items]) grader.noteOn(item.pitch, item.time);
  const score = scoreTempo(grader);
  assert.equal(score.total, 100);
  assert.equal(score.counts.perfect, score.noteCount);
  assert.equal(score.worstMeasure, null);
});

test('박자 맞추기: 어긋난 정도에 따라 판정이 달라진다', () => {
  const grader = tempoGrader('warmup-rh', 'both'); // 한 박 0.6초
  assert.deepEqual(timingWindows(0.6), { perfect: 0.08, good: 0.16, max: 0.24 });
  const [a, b, c, d, e] = grader.items;
  assert.equal(grader.noteOn(a.pitch, a.time + 0.05).item.status, 'perfect');
  assert.equal(grader.noteOn(b.pitch, b.time - 0.12).item.status, 'good');
  assert.equal(grader.noteOn(c.pitch, c.time + 0.2).item.status, 'late');
  assert.equal(grader.noteOn(d.pitch, d.time - 0.2).item.status, 'early');
  assert.equal(grader.noteOn(e.pitch + 1, e.time).type, 'wrong'); // 옆 건반
  assert.deepEqual(grader.advance(e.time + 0.3).map((i) => i.key), [e.key]); // 시간이 지나면 놓침
  assert.equal(grader.noteStatus(a.key), 'ok');
  assert.equal(grader.noteStatus(c.key), 'off');
  assert.equal(grader.noteStatus(e.key), 'miss');
});

test('박자 맞추기: 예비박 때 미리 누른 건반은 채점하지 않는다', () => {
  const grader = tempoGrader('warmup-rh', 'both');
  assert.equal(grader.noteOn(60, -1.2).type, 'ignored');
  assert.equal(grader.extras.length, 0);
});

test('박자 맞추기: 같은 음이 이어질 때 가까운 쪽 음표와 짝짓는다', () => {
  const grader = tempoGrader('twinkle', 'rh'); // 도 도 솔 솔 ...
  const [first, second] = grader.items;
  assert.equal(first.pitch, second.pitch);
  assert.equal(grader.noteOn(60, second.time - 0.02).item, second);
  assert.equal(first.status, 'pending');
});

test('박자 맞추기: 점수 계산과 가장 많이 틀린 마디', () => {
  const grader = tempoGrader('warmup-rh', 'both');
  for (const item of [...grader.items]) {
    if (item.measure === 2) continue; // 3마디를 통째로 놓침
    grader.noteOn(item.pitch, item.time + 0.01);
  }
  const score = scoreTempo(grader);
  assert.equal(score.counts.miss, 4);
  assert.equal(score.pitch, Math.round((100 * 13) / 17));
  assert.equal(score.rhythm, Math.round((100 * 13) / 17));
  assert.deepEqual(score.worstMeasure, { measure: 2, errors: 4 });
  assert.ok(score.total < PASS_SCORE);
});

test('박자 맞추기: 점점 빨라지는 습관을 잡아낸다', () => {
  const grader = tempoGrader('butterfly', 'rh');
  const items = [...grader.items];
  items.forEach((item, i) => grader.noteOn(item.pitch, item.time - (0.14 * i) / items.length));
  const score = scoreTempo(grader);
  assert.ok(score.drift < -0.05, `drift ${score.drift}`);
  assert.match(coachNote({ score, speed: 1, hands: 'rh', hasBoth: true }).title, /빨라졌어요/);
});

test('코멘트: 상황에 맞는 다음 연습을 권한다', () => {
  const failed = { mode: 'tempo', total: 55, pitch: 60, rhythm: 50, noteCount: 20, meanDelta: 0, drift: 0, worstMeasure: { measure: 3, errors: 3 }, counts: { perfect: 5, good: 3, early: 1, late: 1, miss: 10, wrong: 2 } };
  const base = { score: failed, hasBoth: true };
  assert.match(coachNote({ ...base, speed: 1, hands: 'both' }).detail, /천천히 치면서/);
  assert.match(coachNote({ ...base, speed: 0.6, hands: 'both' }).title, /한 손부터/);
  assert.match(coachNote({ ...base, speed: 0.6, hands: 'rh' }).detail, /음 익히기/);

  const shaky = { ...failed, total: 88, counts: { perfect: 17, good: 1, early: 0, late: 1, miss: 1, wrong: 0 } };
  assert.match(coachNote({ score: shaky, speed: 1, hands: 'both', hasBoth: true }).title, /4번째 마디/);

  // 남은 단계가 있는데 '다음 곡으로'라고 말하지 않는다
  const perfect = { ...failed, total: 100, pitch: 100, rhythm: 100, worstMeasure: null, counts: { perfect: 20, good: 0, early: 0, late: 0, miss: 0, wrong: 0 } };
  const full = { score: perfect, speed: 1, hands: 'both', hasBoth: true };
  assert.match(coachNote({ ...full, complete: true }).detail, /다음 곡/);
  assert.match(coachNote({ ...full, complete: false }).detail, /남은 단계/);
  assert.match(coachNote({ ...full, hands: 'rh' }).detail, /양손으로/);
  assert.match(coachNote({ ...full, range: { from: 0, to: 1 } }).detail, /처음부터/);
  const first = { ...shaky, worstMeasure: { measure: 0, errors: 2 } };
  assert.doesNotMatch(coachNote({ score: first, speed: 1, hands: 'both', hasBoth: true }).detail, /앞 마디/);

  const wait = { mode: 'wait', total: 100, pitch: 100, rhythm: null, noteCount: 17, worstMeasure: null, counts: { ok: 17, corrected: 0, wrong: 0 } };
  assert.match(coachNote({ score: wait, speed: 0.6, hands: 'both', hasBoth: false }).detail, /메트로놈에 맞춰/);
});

test('마디별 정확도: 놓친 마디만 낮게 나온다', () => {
  const grader = tempoGrader('butterfly', 'rh');
  for (const item of grader.items) if (item.measure !== 2) grader.noteOn(item.pitch, item.time);
  grader.noteOn(71, grader.items.find((i) => i.measure === 5).time); // 6마디에서 다른 건반 한 번
  const { measures } = scoreTempo(grader);
  assert.equal(measures.length, 16);
  assert.equal(measures[2].accuracy, 0);
  assert.equal(measures[0].accuracy, 1);
  assert.ok(measures[5].accuracy < 1 && measures[5].accuracy > 0.8);

  const { targets } = selectHands(buildTimeline(piece('warmup-rh')), 'rh');
  const waiting = new WaitGrader(targets);
  waiting.noteOn(61);
  for (const target of targets) waiting.noteOn(target.notes[0].pitches[0]);
  const bars = scoreWait(waiting).measures;
  assert.ok(bars[0].accuracy < 1);
  assert.equal(bars[1].accuracy, 1);
});

test('구간 연습: 고른 마디만 0박부터 시작하고, 틀린 마디 번호는 원래 번호로 남는다', () => {
  const timeline = buildTimeline(piece('butterfly'));
  const cut = cutRange(timeline, selectHands(timeline, 'rh'), { from: 9, to: 10 });
  assert.equal(cut.totalBeats, 8);
  assert.equal(cut.targets[0].beat, 0);
  assert.ok(cut.targets.every((t) => t.measure === 9 || t.measure === 10));
  assert.ok(cut.others.every((n) => n.beat >= 0 && n.beat < 8));
  const grader = new TempoGrader(cut.targets, { beatSec: 0.6, beatsPerMeasure: 4, measureCount: cut.measureCount, firstMeasure: cut.firstMeasure });
  grader.noteOn(71, 0.6 * 5); // 두 번째 마디(원래 11마디)에서 다른 건반
  assert.equal(grader.extras[0].measure, 10);
  const whole = cutRange(timeline, selectHands(timeline, 'both'), null);
  assert.equal(whole.totalBeats, timeline.totalBeats);
  assert.equal(whole.targets.length, timeline.events.length);
});

test('과정 데이터: 모든 곡이 한 과정에만 있고, 단계 이름과 표지가 있다', () => {
  const listed = COURSES.flatMap((c) => coursePieces(c));
  assert.equal(listed.length, PIECES.length);
  assert.equal(new Set(listed.map((p) => p.id)).size, PIECES.length);
  const cover = (name) => existsSync(new URL(`../assets/covers/${name}.webp`, import.meta.url));
  for (const c of COURSES) assert.ok(cover(c.cover), `과정 표지 ${c.cover}`);
  for (const p of PIECES) {
    assert.ok(cover(p.cover), `곡 표지 ${p.cover}`);
    assert.equal(new Set(p.steps.map((s) => s.id)).size, p.steps.length, `${p.id} 단계 id 중복`);
    for (const step of p.steps) {
      const { title, meta } = describeStep(p, step);
      assert.ok(title && meta);
      const { targets } = selectHands(buildTimeline(p), p.rh && p.lh ? step.hands : 'both');
      assert.ok(targets.length > 0, `${p.id} ${step.id}`);
    }
  }
});

test('기록: 단계를 통과하면 다음 단계로 넘어가고, 구간 연습은 통과로 세지 않는다', () => {
  const p = piece('butterfly');
  assert.equal(store.progress(p).next.id, 'wait-rh');
  const run = { mode: 'wait', hands: 'rh', speed: 0.6, score: 90, pitch: 90 };
  store.recordRun(p.id, { ...run, stepId: 'wait-rh', passed: true, range: { from: 0, to: 1 } });
  assert.equal(store.progress(p).done, 0);
  store.recordRun(p.id, { ...run, stepId: 'wait-rh', passed: true });
  store.recordRun(p.id, { ...run, stepId: 'wait-rh', passed: true });
  assert.equal(store.progress(p).done, 1);
  assert.equal(store.progress(p).next.id, 'tempo-rh-60');
  store.recordRun(p.id, { mode: 'tempo', hands: 'rh', speed: 0.6, score: 70, pitch: 80, rhythm: 60, passed: false, stepId: 'tempo-rh-60' });
  assert.equal(store.progress(p).done, 1);
  assert.equal(store.progress(p).best, 70);
  assert.equal(store.history().length, 4);
  assert.equal(store.streak(), 1);
  assert.equal(store.week().filter((d) => d.today && d.practiced).length, 1);
  assert.equal(store.month(2026, 1).filter(Boolean).length, 28);
  assert.equal(store.coverOf(dayKey(), piece), 'butterfly');
  store.clearRecords();
  assert.equal(store.progress(p).done, 0);
});
