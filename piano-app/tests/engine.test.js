// 채점 로직 자동 테스트.  실행: piano-app 폴더에서  npm test
import test from 'node:test';
import assert from 'node:assert/strict';

import { PIECES } from '../js/data/pieces.js';
import { pitchToMidi, parseMeasure, midiToSolfege } from '../js/engine/notation.js';
import { buildTimeline, selectHands, targetPitches } from '../js/engine/timeline.js';
import { WaitGrader, TempoGrader, scoreWait, scoreTempo, timingWindows, PASS_SCORE } from '../js/engine/graders.js';
import { teacherNote } from '../js/engine/feedback.js';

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
  const note = teacherNote({ score, speed: 1, hands: 'rh', hasBoth: true, passed: true, grapes: 3 });
  assert.match(note.fix, /빨라졌어요/);
  assert.match(note.next, /포도알 7개/);
});

test('선생님 한마디: 상황에 맞는 다음 연습을 권한다', () => {
  const failed = { mode: 'tempo', total: 55, pitch: 60, rhythm: 50, noteCount: 20, meanDelta: 0, drift: 0, worstMeasure: { measure: 3, errors: 3 }, counts: { perfect: 5, good: 3, early: 1, late: 1, miss: 10, wrong: 2 } };
  const base = { score: failed, hasBoth: true, passed: false, grapes: 0 };
  assert.match(teacherNote({ ...base, speed: 1, hands: 'both' }).next, /속도를 한 단계 낮춰/);
  assert.match(teacherNote({ ...base, speed: 0.6, hands: 'both' }).next, /한 손씩/);
  assert.match(teacherNote({ ...base, speed: 0.6, hands: 'rh' }).next, /기다림 모드/);
  assert.match(teacherNote({ ...base, speed: 1, hands: 'both' }).fix, /4마디/);

  const wait = { mode: 'wait', total: 100, pitch: 100, rhythm: null, noteCount: 17, worstMeasure: null, counts: { ok: 17, corrected: 0, wrong: 0 } };
  assert.match(teacherNote({ score: wait, speed: 0.6, hands: 'both', hasBoth: false, passed: false, grapes: 0 }).next, /박자 맞추기/);
});
