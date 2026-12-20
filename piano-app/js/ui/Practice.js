// 연습 화면: 악보를 보며 치고, 채점받고, 결과를 본다.
//   기다림 모드   = 맞는 건반을 칠 때까지 악보가 기다린다 (음 익히기)
//   박자 맞추기   = 메트로놈에 맞춰 악보가 흐른다 (음정 + 박자 채점, 80점 이상이면 포도알)

import { html, useState, useEffect, useRef, useMemo } from '../lib.js';
import { buildTimeline, selectHands, targetPitches } from '../engine/timeline.js';
import { WaitGrader, TempoGrader, scoreWait, scoreTempo, PASS_SCORE } from '../engine/graders.js';
import { teacherNote } from '../engine/feedback.js';
import { input } from '../io/input.js';
import { synth } from '../io/synth.js';
import { store } from '../store.js';
import { ScoreView } from './ScoreView.js';
import { PianoKeys } from './PianoKeys.js';
import { Result } from './Result.js';
import { MidiButton } from './MidiPanel.js';
import { ChevronLeft, ChevronRight, Play, Stop, Tempo } from './icons.js';
import { useViewport } from './viewport.js';

const SPEEDS = [0.6, 0.8, 1];
const HAND_LABELS = { both: '양손', rh: '오른손', lh: '왼손' };
const COUNT_WORDS = ['하나', '둘', '셋', '넷', '다섯', '여섯'];

function Segmented({ label, value, options, onChange, disabled }) {
  return html`
    <div class="seg" role="group" aria-label=${label}>
      ${options.map(
        ([key, text]) => html`
          <button type="button" class=${value === key ? 'on' : ''} aria-pressed=${value === key} disabled=${disabled} onClick=${() => onChange(key)}>
            ${text}
          </button>
        `,
      )}
    </div>
  `;
}

export function Practice({ piece, midi, onConnect, onBack }) {
  const timeline = useMemo(() => buildTimeline(piece), [piece]);
  const hasBoth = !!(piece.rh && piece.lh);

  const [mode, setMode] = useState('wait');
  const [hands, setHands] = useState('both');
  const [speed, setSpeed] = useState(0.6);
  const [metronome, setMetronome] = useState(true);
  const [showHints, setShowHints] = useState(true);
  // 처음 여는 곡은 치기 전에 "이 곡의 포인트"를 먼저 보여 준다.
  const [lessonOpen, setLessonOpen] = useState(() => store.piece(piece.id).runs === 0);
  // 진짜 피아노로 칠 때 화면 건반은 길잡이 띠로 접어 둔다.
  const [keysMini, setKeysMini] = useState(midi.status === 'connected');
  useEffect(() => {
    if (midi.status === 'connected') setKeysMini(true);
  }, [midi.status]);

  // 폰에서는 악보를 조금 줄여 한 화면에 더 많이 담는다.
  const viewport = useViewport();
  const narrow = viewport.w < 600;
  const scoreScale = viewport.h < 480 ? 0.82 : narrow ? 0.9 : 1;

  const [phase, setPhase] = useState('idle'); // idle | countin | playing | demo | done
  const [states, setStates] = useState({});
  const [current, setCurrent] = useState([]);
  const [hints, setHints] = useState([]);
  const [pressed, setPressed] = useState(() => new Set());
  const [flash, setFlash] = useState({});
  const [count, setCount] = useState(null);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);

  const selection = useMemo(() => selectHands(timeline, hasBoth ? hands : 'both'), [timeline, hands, hasBoth]);

  // 진행 중인 연주의 상태. 화면을 다시 그리지 않아도 되는 값들은 여기 둔다.
  const session = useRef({ phase: 'idle', grader: null, raf: 0, timers: new Set() }).current;
  const live = useRef({});
  live.current = { mode, speed, hands, metronome, selection };
  window.__dasi.session = session; // 자동 점검용

  // 화면 건반의 범위. 폰 세로처럼 좁은 화면에서는 지금 연습하는 손이 쓰는 음역만 보여 줘서 건반을 크게 한다.
  const [low, high] = useMemo(() => {
    const downToC = (p) => p - (p % 12);
    const upToC = (p) => (p % 12 === 0 ? p : downToC(p) + 12);
    const span = (pitches) => [downToC(Math.min(...pitches)), upToC(Math.max(...pitches))];
    if (narrow) return span(selection.targets.flatMap(targetPitches));
    const [lo, hi] = span(timeline.events.flatMap(targetPitches));
    return [Math.min(48, lo), Math.max(72, hi)];
  }, [timeline, selection, narrow]);

  // ── 화면 표시 도우미 ──

  const later = (fn, ms) => {
    const id = setTimeout(() => {
      session.timers.delete(id);
      fn();
    }, ms);
    session.timers.add(id);
  };

  const flashKey = (pitch, tone) => {
    setFlash((prev) => ({ ...prev, [pitch]: tone }));
    later(() => setFlash((prev) => {
      const next = { ...prev };
      delete next[pitch];
      return next;
    }), 260);
  };

  const pointAt = (target) => {
    setCurrent(target ? target.notes.map((n) => n.key) : []);
  };

  const stop = () => {
    cancelAnimationFrame(session.raf);
    synth.stopAll();
    session.grader = null;
    session.phase = 'idle';
    setPhase('idle');
    setCount(null);
    setCurrent([]);
    setHints([]);
  };

  const clearMarks = () => {
    setStates({});
    setProgress(0);
    setResult(null);
  };

  // ── 연주 끝 ──

  const finish = () => {
    cancelAnimationFrame(session.raf);
    const grader = session.grader;
    if (!grader) return;
    const { mode: runMode, speed: runSpeed, hands: runHands } = live.current;
    const score = runMode === 'wait' ? scoreWait(grader) : scoreTempo(grader);
    const passed = score.mode === 'tempo' && score.total >= PASS_SCORE;
    const grapes = store.recordRun(piece.id, { score: score.total, mode: score.mode, passed });
    const note = teacherNote({ score, speed: runSpeed, hands: runHands, hasBoth, passed, grapes: grapes.grapesAfter });

    if (runMode === 'tempo') {
      const final = {};
      for (const item of grader.items) final[item.key] = grader.noteStatus(item.key);
      setStates(final);
    }
    session.grader = null;
    session.phase = 'done';
    setPhase('done');
    setCurrent([]);
    setHints([]);
    setResult({ score, passed, note, speed: runSpeed, ...grapes });
  };

  // ── 기다림 모드 ──

  const startWait = () => {
    const { targets } = live.current.selection;
    session.grader = new WaitGrader(targets);
    session.phase = 'playing';
    setPhase('playing');
    pointAt(targets[0]);
    setHints(targetPitches(targets[0]));
  };

  const waitNote = (pitch) => {
    const grader = session.grader;
    const r = grader.noteOn(pitch);
    if (r.type === 'wrong') return flashKey(pitch, 'bad');
    if (r.type === 'ignored') return;
    flashKey(pitch, 'ok');
    if (r.type !== 'complete') return;

    setStates((prev) => {
      const next = { ...prev };
      for (const n of r.target.notes) next[n.key] = r.status === 'ok' ? 'ok' : 'off';
      return next;
    });
    setProgress(grader.index);

    // 반대 손 음은 앱이 대신 쳐 준다.
    const upcoming = grader.targets[grader.index];
    const until = upcoming ? upcoming.beat : Infinity;
    for (const n of live.current.selection.others) {
      if (n.beat >= r.target.beat && n.beat < until) for (const p of n.pitches) synth.play(p, synth.now + 0.01, 0.6, 0.5);
    }

    if (grader.done) {
      setCurrent([]);
      setHints([]);
      later(finish, 450);
    } else {
      pointAt(upcoming);
      setHints(targetPitches(upcoming));
    }
  };

  // ── 박자 맞추기 ──

  const startTempo = () => {
    const { speed: runSpeed, metronome: click, selection: sel } = live.current;
    const beatSec = 60 / (piece.tempo * runSpeed);
    const grader = new TempoGrader(sel.targets, {
      beatSec,
      beatsPerMeasure: timeline.beatsPerMeasure,
      measureCount: timeline.measureCount,
    });

    const countBeats = timeline.beatsPerMeasure;
    const lead = 0.12;
    const firstClick = synth.now + lead;
    const firstBeat = firstClick + countBeats * beatSec;
    for (let i = 0; i < countBeats; i++) synth.click(firstClick + i * beatSec, i === 0);
    if (click) {
      for (let b = 0; b < timeline.totalBeats; b++) synth.click(firstBeat + b * beatSec, b % timeline.beatsPerMeasure === 0);
    }
    for (const n of sel.others) {
      for (const p of n.pitches) synth.play(p, firstBeat + n.beat * beatSec, n.beats * beatSec * 0.92, 0.5);
    }

    Object.assign(session, {
      grader,
      beatSec,
      countBeats,
      targets: sel.targets,
      cursor: -1,
      hint: -1,
      // 곡의 첫 박이 들리는 순간의 시계 값(밀리초)
      zero: performance.now() + (lead + countBeats * beatSec + synth.latency) * 1000,
      end: timeline.totalBeats * beatSec + 0.35,
      phase: 'countin',
    });
    setPhase('countin');
    pointAt(sel.targets[0]);
    tempoFrame();
  };

  const tempoFrame = () => {
    session.raf = requestAnimationFrame(tempoFrame);
    const grader = session.grader;
    const t = (performance.now() - session.zero) / 1000;

    if (session.phase === 'countin') {
      if (t < 0) setCount(session.countBeats - Math.ceil(-t / session.beatSec) + 1);
      else {
        session.phase = 'playing';
        setPhase('playing');
        setCount(null);
      }
    }

    const missed = grader.advance(t);
    if (missed.length) {
      setStates((prev) => {
        const next = { ...prev };
        for (const item of missed) next[item.key] = grader.noteStatus(item.key) || next[item.key];
        return next;
      });
      setProgress(grader.judged);
    }

    // 커서는 박에 딱 맞춰 움직이고, 건반 힌트는 다음에 칠 음을 미리 보여 준다.
    const targets = session.targets;
    let cursor = Math.max(0, session.cursor);
    while (cursor + 1 < targets.length && targets[cursor + 1].beat * session.beatSec <= t) cursor += 1;
    if (cursor !== session.cursor) {
      session.cursor = cursor;
      pointAt(targets[cursor]);
    }
    let hint = Math.max(0, session.hint);
    while (hint < targets.length && targets[hint].beat * session.beatSec < t - 0.1) hint += 1;
    if (hint !== session.hint) {
      session.hint = hint;
      setHints(hint < targets.length ? targetPitches(targets[hint]) : []);
    }

    if (t > session.end) finish();
  };

  const tempoNote = (pitch, time) => {
    const grader = session.grader;
    const r = grader.noteOn(pitch, (time - session.zero) / 1000);
    if (r.type === 'ignored') return;
    if (r.type === 'wrong') return flashKey(pitch, 'bad');
    flashKey(pitch, r.item.status === 'perfect' || r.item.status === 'good' ? 'ok' : 'off');
    const status = grader.noteStatus(r.item.key);
    if (status) setStates((prev) => ({ ...prev, [r.item.key]: status }));
    setProgress(grader.judged);
  };

  // ── 모범 연주 ──

  const startDemo = () => {
    synth.ensure();
    stop();
    clearMarks();
    const beatSec = 60 / (piece.tempo * live.current.speed);
    const lead = 0.15;
    const begin = synth.now + lead;
    for (const event of timeline.events) {
      for (const n of event.notes) {
        for (const p of n.pitches) synth.play(p, begin + n.beat * beatSec, n.beats * beatSec * 0.92, n.hand === 'rh' ? 0.75 : 0.5);
      }
    }
    Object.assign(session, {
      beatSec,
      cursor: -1,
      zero: performance.now() + (lead + synth.latency) * 1000,
      end: timeline.totalBeats * beatSec + 0.3,
      phase: 'demo',
    });
    setPhase('demo');
    demoFrame();
  };

  const demoFrame = () => {
    session.raf = requestAnimationFrame(demoFrame);
    const t = (performance.now() - session.zero) / 1000;
    const events = timeline.events;
    let cursor = session.cursor;
    while (cursor + 1 < events.length && events[cursor + 1].beat * session.beatSec <= t) cursor += 1;
    if (cursor !== session.cursor) {
      session.cursor = cursor;
      pointAt(events[cursor]);
      setHints(targetPitches(events[cursor]));
    }
    if (t > session.end) stop();
  };

  // ── 버튼 ──

  const start = () => {
    synth.ensure();
    stop();
    clearMarks();
    setLessonOpen(false);
    if (live.current.mode === 'wait') startWait();
    else startTempo();
  };

  const busy = phase === 'countin' || phase === 'playing' || phase === 'demo';

  // 입력 받기. 함수가 매번 새로 만들어지므로 최신 것을 ref로 가리킨다.
  const onInput = useRef(null);
  onInput.current = (event) => {
    setPressed((prev) => {
      const next = new Set(prev);
      if (event.type === 'on') next.add(event.pitch);
      else next.delete(event.pitch);
      return next;
    });
    if (event.type !== 'on' || !session.grader) return;
    if (session.phase !== 'playing' && session.phase !== 'countin') return;
    if (live.current.mode === 'wait') waitNote(event.pitch);
    else tempoNote(event.pitch, event.time);
  };

  useEffect(() => {
    const off = input.on((event) => onInput.current(event));
    return () => {
      off();
      cancelAnimationFrame(session.raf);
      for (const id of session.timers) clearTimeout(id);
      synth.stopAll();
    };
  }, []);

  // 연습 화면이 떠 있는 동안에는 기기 화면이 꺼지지 않게 한다. 지원하지 않는 기기에서는 조용히 넘어간다.
  useEffect(() => {
    let lock = null;
    let closed = false;
    const keepAwake = async () => {
      try {
        lock = (await navigator.wakeLock?.request('screen')) || null;
        if (closed) lock?.release();
      } catch {
        // 허용되지 않는 환경
      }
    };
    const onVisible = () => document.visibilityState === 'visible' && keepAwake();
    keepAwake();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      closed = true;
      document.removeEventListener('visibilitychange', onVisible);
      lock?.release?.().catch(() => {});
    };
  }, []);

  // 설정을 바꾸면 하던 연주는 멈추고 표시를 지운다.
  const change = (setter) => (value) => {
    stop();
    clearMarks();
    setter(value);
  };

  const total = mode === 'wait' ? selection.targets.length : selection.targets.reduce((sum, t) => sum + targetPitches(t).length, 0);
  let status;
  if (phase === 'countin') status = '예비박을 듣고 있어요';
  else if (phase === 'playing') status = html`<span class="num">${progress} / ${total}</span> 음`;
  else if (phase === 'demo') status = '모범 연주를 들려주고 있어요';
  else if (narrow && hasBoth && hands === 'both' && midi.status !== 'connected' && !keysMini) status = '양손은 폰을 가로로 돌리면 건반이 커져요.';
  else if (mode === 'wait') status = '맞는 건반을 칠 때까지 악보가 기다려요.';
  else status = '메트로놈이 한 마디 울린 뒤 시작해요.';

  const dimHand = hasBoth && hands !== 'both' ? (hands === 'rh' ? 'lh' : 'rh') : null;

  return html`
    <div class=${`practice ${busy ? 'is-busy' : ''}`}>
      <header class="p-top">
        <button type="button" class="icon-btn" aria-label="뒤로 가기" onClick=${onBack}>${ChevronLeft}</button>
        <div class="piece-name">
          <h1>${piece.title}</h1>
          <p><span>${piece.origin}</span><span aria-hidden="true">·</span><${Tempo} bpm=${Math.round(piece.tempo * speed)} /></p>
        </div>
        <${MidiButton} midi=${midi} onConnect=${onConnect} />
      </header>

      <button type="button" class="lesson-strip" aria-haspopup="dialog" onClick=${() => setLessonOpen(true)}>
        <span class="tag">이 곡의 포인트</span>
        <span class="goal">${piece.lesson.goal}</span>
        ${ChevronRight}
      </button>

      <div class="stage">
        <${ScoreView} piece=${piece} timeline=${timeline} states=${states} current=${current} dimHand=${dimHand} scale=${scoreScale} />
        ${count !== null && html`<div class="count" aria-live="assertive"><span>${COUNT_WORDS[count - 1] || count}</span></div>`}
      </div>

      <div class="controls">
        <${Segmented}
          label="연습 방식"
          value=${mode}
          options=${[['wait', '기다림'], ['tempo', '박자 맞추기']]}
          onChange=${change(setMode)}
        />
        ${hasBoth &&
        html`<${Segmented}
          label="연습할 손"
          value=${hands}
          options=${Object.entries(HAND_LABELS)}
          onChange=${change(setHands)}
        />`}
        <${Segmented}
          label="속도"
          value=${speed}
          options=${SPEEDS.map((s) => [s, `${Math.round(s * 100)}%`])}
          onChange=${change(setSpeed)}
        />
        <label class="check"><input id="opt-metronome" type="checkbox" checked=${metronome} onChange=${(e) => change(setMetronome)(e.target.checked)} /> 메트로놈</label>
        <label class="check"><input id="opt-hints" type="checkbox" checked=${showHints} onChange=${(e) => setShowHints(e.target.checked)} /> 건반 힌트</label>
      </div>

      <div class="actions">
        <p class="status" aria-live="polite">${status}</p>
        <button type="button" class="btn" onClick=${phase === 'demo' ? stop : startDemo} disabled=${phase === 'countin' || phase === 'playing'}>
          ${phase === 'demo' ? '멈춤' : '모범 연주'}
        </button>
        <button type="button" class="btn primary" onClick=${busy && phase !== 'demo' ? stop : start}>
          ${phase === 'countin' || phase === 'playing' ? html`${Stop} 멈춤` : html`${Play} 시작`}
        </button>
      </div>

      <${PianoKeys}
        low=${low}
        high=${high}
        pressed=${pressed}
        hints=${showHints || phase === 'demo' ? hints : []}
        flash=${flash}
        mini=${keysMini}
        onToggleMini=${() => setKeysMini(!keysMini)}
      />

      ${lessonOpen &&
      html`
        <div class="sheet-backdrop" onClick=${(e) => e.target === e.currentTarget && setLessonOpen(false)}>
          <section class="sheet" role="dialog" aria-modal="true" aria-labelledby="lesson-title">
            <div class="sheet-body">
              <header>
                <p class="label">${piece.title} · 이 곡의 포인트</p>
                <h2 id="lesson-title">${piece.lesson.goal}</h2>
              </header>
              <ol class="lesson-points">
                ${piece.lesson.points.map((point) => html`<li><span>${point}</span></li>`)}
              </ol>
              <div class="lesson-steps">
                <p class="label">추천 순서</p>
                <ol class="flow">
                  ${piece.lesson.steps.map((step) => html`<li>${step}</li>`)}
                </ol>
              </div>
              ${piece.story && html`<p class="lesson-story">${piece.story}</p>`}
            </div>
            <footer class="sheet-actions">
              <button type="button" class="btn primary" onClick=${() => setLessonOpen(false)}>악보 보기</button>
            </footer>
          </section>
        </div>
      `}

      ${result && html`<${Result} result=${result} piece=${piece} onRetry=${start} onBack=${onBack} />`}
    </div>
  `;
}
