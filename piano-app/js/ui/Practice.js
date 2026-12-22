// 연습 화면: 악보를 보며 치고, 채점받고, 결과를 본다.
//   음 익히기(wait)     = 맞는 건반을 칠 때까지 악보가 기다린다
//   박자 맞추기(tempo)  = 메트로놈에 맞춰 악보가 흐른다 (음정 + 박자 채점, 80점 이상이면 단계 완료)

import { html, useState, useEffect, useRef, useMemo } from '../lib.js';
import { describeStep } from '../data/pieces.js';
import { buildTimeline, selectHands, cutRange, fingerMap, targetPitches } from '../engine/timeline.js';
import { WaitGrader, TempoGrader, scoreWait, scoreTempo, PASS_SCORE } from '../engine/graders.js';
import { coachNote } from '../engine/feedback.js';
import { input } from '../io/input.js';
import { synth } from '../io/synth.js';
import { store } from '../store.js';
import { barName, midiToSolfege, rangeName } from '../engine/notation.js';
import { ScoreView } from './ScoreView.js';
import { PianoKeys } from './PianoKeys.js';
import { Result } from './Result.js';
import { Choice, IconButton, Sheet, Switch } from './parts.js';
import { Close, Play, Sliders, Speaker } from './icons.js';
import { useViewport } from './viewport.js';

const NO_HINTS = new Map();
const HAND_NAMES = { rh: '오른손', lh: '왼손' };
const COUNT_WORDS = ['하나', '둘', '셋', '넷', '다섯', '여섯'];
const MODES = [['wait', '음 익히기'], ['tempo', '박자 맞추기']];
const HANDS = [['rh', '오른손'], ['lh', '왼손'], ['both', '양손']];
const SPEEDS = [[0.6, '천천히'], [0.8, '조금 느리게'], [1, '원래 빠르기']];

/** 지금 설정과 같은 연습 단계. 없으면 자유 연습이다. */
function matchStep(piece, { mode, hands, speed }) {
  return piece.steps.find((s) => s.mode === mode && s.hands === hands && (mode === 'wait' || s.speed === speed)) || null;
}

/**
 * @param {{piece: object, stepId: string, listen?: boolean, midi: object, onClose: () => void, onNextPiece: (id: string) => void, nextPiece: object|null}} props
 */
export function Practice({ piece, stepId, listen = false, midi, onClose, onNextPiece, nextPiece }) {
  const timeline = useMemo(() => buildTimeline(piece), [piece]);
  const hasBoth = !!(piece.rh && piece.lh);
  const fingers = useMemo(() => fingerMap(timeline), [timeline]);
  const hintsOf = (target) => new Map(target.notes.flatMap((n) => n.pitches.map((p) => [p, fingers.get(n.key) || ''])));
  const { metronome, hints: showHints, keyNames, largeScore } = store.settings;

  const [setup, setSetup] = useState(() => {
    const { mode, hands, speed } = piece.steps.find((s) => s.id === stepId) || piece.steps[0];
    return { mode, hands, speed, range: null };
  });
  const { mode, hands, speed, range } = setup;
  const step = matchStep(piece, setup);
  const label = describeStep(piece, setup);
  const [sheet, setSheet] = useState(false);

  // 폰에서는 악보를 조금 줄여 한 화면에 더 많이 담는다.
  const viewport = useViewport();
  const narrow = viewport.w < 600;
  const lying = viewport.h < 500 && viewport.w > viewport.h;
  const scoreScale = (lying ? 1.15 : narrow ? (viewport.h < 700 ? 0.92 : 0.98) : viewport.h < 860 ? 1.12 : 1.2) * (largeScore ? 1.2 : 1);

  const [phase, setPhase] = useState('idle'); // idle | countin | playing | demo | done
  const [states, setStates] = useState({});
  const [current, setCurrent] = useState([]);
  const [hints, setHints] = useState(NO_HINTS);
  const [pressed, setPressed] = useState(() => new Set());
  const [flash, setFlash] = useState({});
  const [count, setCount] = useState(null);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);
  const [silent, setSilent] = useState(false); // 방금 연주에 들어온 음이 하나도 없었다

  const selection = useMemo(
    () => cutRange(timeline, selectHands(timeline, hasBoth ? hands : 'both'), range),
    [timeline, hands, hasBoth, range],
  );

  // 진행 중인 연주의 상태. 화면을 다시 그리지 않아도 되는 값들은 여기 둔다.
  const session = useRef({ phase: 'idle', grader: null, raf: 0, timers: new Set() }).current;
  const live = useRef({});
  live.current = { mode, speed, hands, range, metronome, selection };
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
    setHints(NO_HINTS);
  };

  const clearMarks = () => {
    setStates({});
    setProgress(0);
    setResult(null);
    setSilent(false);
  };

  // ── 연주 끝 ──

  const finish = () => {
    cancelAnimationFrame(session.raf);
    const grader = session.grader;
    if (!grader) return;
    const run = live.current;
    // 건반을 한 번도 안 누른 채 끝났으면 기록하지 않는다.
    if (run.mode === 'tempo' && !grader.extras.length && grader.items.every((i) => i.status === 'pending' || i.status === 'miss')) {
      stop();
      clearMarks();
      setSilent(true);
      return;
    }
    const score = run.mode === 'wait' ? scoreWait(grader) : scoreTempo(grader);
    // 음 익히기는 끝까지 치면 완료, 박자 맞추기는 80점부터 완료다.
    const passed = score.mode === 'wait' || score.total >= PASS_SCORE;
    const wasComplete = store.progress(piece).complete;
    store.recordRun(piece.id, {
      stepId: matchStep(piece, run)?.id || null,
      mode: run.mode,
      hands: hasBoth ? run.hands : 'both',
      speed: run.mode === 'wait' ? null : run.speed,
      score: score.total,
      pitch: score.pitch,
      rhythm: score.rhythm,
      passed,
      range: run.range,
    });
    const { complete } = store.progress(piece);
    const pieceDone = !wasComplete && complete;
    const note = coachNote({ score, speed: run.speed, hands: run.hands, hasBoth, range: run.range, complete, hasNext: !!nextPiece });

    if (run.mode === 'tempo') {
      const final = {};
      for (const item of grader.items) final[item.key] = grader.noteStatus(item.key);
      setStates(final);
    }
    session.grader = null;
    session.phase = 'done';
    setPhase('done');
    setCurrent([]);
    setHints(NO_HINTS);
    setResult({ score, passed, pieceDone, note, range: run.range });
  };

  // ── 음 익히기 ──

  const startWait = () => {
    const { targets } = live.current.selection;
    session.grader = new WaitGrader(targets);
    session.phase = 'playing';
    setPhase('playing');
    pointAt(targets[0]);
    setHints(hintsOf(targets[0]));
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
      setHints(NO_HINTS);
      later(() => session.grader === grader && finish(), 450);
    } else {
      pointAt(upcoming);
      setHints(hintsOf(upcoming));
    }
  };

  // ── 박자 맞추기 ──

  const startTempo = () => {
    const { speed: runSpeed, metronome: click, selection: sel } = live.current;
    const beatSec = 60 / (piece.tempo * runSpeed);
    const grader = new TempoGrader(sel.targets, {
      beatSec,
      beatsPerMeasure: timeline.beatsPerMeasure,
      measureCount: sel.measureCount,
      firstMeasure: sel.firstMeasure,
    });

    const countBeats = timeline.beatsPerMeasure;
    const lead = 0.12;
    const firstClick = synth.now + lead;
    const firstBeat = firstClick + countBeats * beatSec;
    for (let i = 0; i < countBeats; i++) synth.click(firstClick + i * beatSec, i === 0);
    if (click) {
      for (let b = 0; b < sel.totalBeats; b++) synth.click(firstBeat + b * beatSec, b % timeline.beatsPerMeasure === 0);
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
      end: sel.totalBeats * beatSec + 0.35,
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
      if (t < 0) {
        const n = session.countBeats - Math.ceil(-t / session.beatSec) + 1;
        setCount(n > 0 ? n : null);
      } else {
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
      setHints(hint < targets.length ? hintsOf(targets[hint]) : NO_HINTS);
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

  /** 악보를 들려준다. 구간 연습 중이면 그 구간만. pace = 원래 빠르기의 몇 배로 들려줄지 */
  const startDemo = (pace) => {
    synth.ensure();
    stop();
    clearMarks();
    const beatSec = 60 / (piece.tempo * pace);
    const lead = 0.15;
    const begin = synth.now + lead;
    const part = cutRange(timeline, selectHands(timeline, 'both'), live.current.range);
    for (const event of part.targets) {
      for (const n of event.notes) {
        for (const p of n.pitches) synth.play(p, begin + event.beat * beatSec, n.beats * beatSec * 0.92, n.hand === 'rh' ? 0.75 : 0.5);
      }
    }
    Object.assign(session, {
      beatSec,
      pace,
      targets: part.targets,
      cursor: -1,
      zero: performance.now() + (lead + synth.latency) * 1000,
      end: part.totalBeats * beatSec + 0.3,
      phase: 'demo',
    });
    setPhase('demo');
    demoFrame();
  };

  const demoFrame = () => {
    session.raf = requestAnimationFrame(demoFrame);
    const t = (performance.now() - session.zero) / 1000;
    const events = session.targets;
    let cursor = session.cursor;
    while (cursor + 1 < events.length && events[cursor + 1].beat * session.beatSec <= t) cursor += 1;
    if (cursor !== session.cursor) {
      session.cursor = cursor;
      pointAt(events[cursor]);
      setHints(hintsOf(events[cursor]));
    }
    if (t > session.end) stop();
  };

  // ── 버튼 ──

  const start = () => {
    synth.ensure();
    stop();
    clearMarks();
    if (live.current.mode === 'wait') startWait();
    else startTempo();
  };

  // 음 익히기의 마지막 음을 친 직후에 누르면, 버리지 않고 바로 결과를 보여 준다.
  const press = () => {
    if (phase !== 'countin' && phase !== 'playing' && phase !== 'demo') start();
    else if (live.current.mode === 'wait' && session.grader?.done) finish();
    else stop();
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

  const stopNow = useRef(stop);
  stopNow.current = stop;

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
    const onVisible = () => {
      if (document.visibilityState === 'visible') return keepAwake();
      // 다른 앱으로 넘어가면 메트로놈에 맞추던 연주는 멈춘다. 음 익히기는 기다려 주는 방식이라 그 자리에 둔다.
      if (session.phase === 'demo' || (session.grader && live.current.mode === 'tempo')) stopNow.current();
    };
    keepAwake();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      closed = true;
      document.removeEventListener('visibilitychange', onVisible);
      lock?.release?.().catch(() => {});
    };
  }, []);

  // 단계나 설정을 바꾸면 하던 연주는 멈추고 표시를 지운다.
  const change = (patch) => {
    stop();
    clearMarks();
    setSetup((prev) => ({ ...prev, ...patch }));
  };

  useEffect(() => {
    if (listen) startDemo(1);
  }, []);

  // 화면을 돌려 건반 범위가 바뀌면 눌린 채로 남은 건반을 푼다.
  useEffect(() => setPressed(new Set()), [low, high]);

  // 진행 막대는 마디 단위. 지금 커서가 있는 마디까지 채운다.
  const from = selection.firstMeasure;
  const bars = selection.measureCount;
  const playing = phase === 'countin' || phase === 'playing';
  const here = current.length ? Number(current[0].split(':')[0]) - from : phase === 'done' ? bars : -1;

  const cramped = narrow && hasBoth && hands === 'both' && midi.status !== 'connected';
  // 피아노가 있다고 답했지만 연결되지 않은 사람은 진짜 피아노를 치고 있을 수 있다.
  const unheard = midi.status !== 'connected' && ['digital', 'acoustic'].includes(store.settings.piano);
  let status;
  if (phase === 'countin') status = `${COUNT_WORDS[timeline.beatsPerMeasure - 1]}까지 듣고 첫 음을 쳐요`;
  else if (phase === 'demo') status = session.pace < 1 ? '느리게 들려주고 있어요' : '원래 이렇게 들려요';
  else if (phase === 'playing' && mode === 'wait') {
    const target = selection.targets[progress];
    status = target && html`<b>${target.notes.map((n) => `${hasBoth ? `${HAND_NAMES[n.hand]} ` : ''}${n.pitches.map(midiToSolfege).join(' ')}`).join(', ')}</b>`;
  } else if (phase === 'playing') status = html`<b>${barName(from + Math.max(0, here))}</b>, ${label.meta}`;
  else if (silent) status = `들어온 음이 없어요. ${midi.status === 'connected' ? '케이블과 전원을 확인해 주세요' : '화면 건반으로 쳐 보세요'}`;
  else if (unheard) status = '시작을 누르고 화면 건반으로 쳐요';
  else if (cramped) status = '폰을 가로로 돌리면 건반이 커져요';
  else if (mode === 'wait') status = '칠 때까지 악보가 기다려요';
  else status = `${COUNT_WORDS.slice(0, timeline.beatsPerMeasure).join(', ')}을 세고 시작해요`;

  const dimHand = hasBoth && hands !== 'both' ? (hands === 'rh' ? 'lh' : 'rh') : null;
  const rangeText = range && rangeName(range);

  let about = '연습 단계에 없는 설정이에요. 기록에는 남지만 단계 완료에는 들어가지 않아요.';
  if (range) about = `${rangeText} 연습하는 중이에요. 단계 완료에는 들어가지 않아요.`;
  else if (step) about = `이 곡의 ${piece.steps.indexOf(step) + 1}단계예요. ${mode === 'wait' ? '끝까지 치면' : `${PASS_SCORE}점 이상이면`} 완료돼요.`;

  const goNext = () => {
    const next = store.progress(piece).next;
    if (next) change({ mode: next.mode, hands: next.hands, speed: next.speed, range: null });
    else if (nextPiece) onNextPiece(nextPiece.id);
    else onClose();
  };
  const drill = (measure) => change({ range: { from: Math.max(0, measure - 1), to: measure } });

  return html`
    <div class=${`practice t-${piece.cover} ${busy ? 'is-busy' : ''} ${midi.status === 'connected' ? 'has-piano' : ''}`}>
      <header class="p-top">
        <${IconButton} label="연습 끝내기" onClick=${onClose}><${Close} /><//>
        <div class="p-name">
          <h1>${piece.title}</h1>
          <p>${phase === 'demo' ? '들어 보기' : `${label.title}${rangeText ? `, ${rangeText}` : ''}`}</p>
        </div>
        <${IconButton} label="연습 설정" aria-haspopup="dialog" onClick=${() => { stop(); setSheet(true); }}><${Sliders} /><//>
        <div class="p-progress" aria-hidden="true">
          ${Array.from({ length: bars }, (_, i) => html`<i class=${i < here ? 'on' : i === here ? 'at' : ''}></i>`)}
        </div>
      </header>

      <div class="stage">
        <${ScoreView} piece=${piece} timeline=${timeline} states=${states} current=${current} dimHand=${phase === 'demo' ? null : dimHand} scale=${scoreScale} fit=${true} range=${range} />
        ${silent && html`<p class="no-notes" aria-hidden="true">${status}</p>`}
        ${count !== null && html`<div class="count" aria-live="assertive"><span key=${count}>${COUNT_WORDS[count - 1] || count}</span></div>`}
      </div>

      <div class="transport">
        <p aria-live="polite">${status}</p>
        ${!busy && html`<button type="button" class="btn outline" onClick=${() => startDemo(mode === 'wait' ? 1 : speed)}><${Speaker} size=${20} />들어 보기</button>`}
        <button type="button" class="btn go" onClick=${press}>
          ${busy ? html`<${Close} size=${18} />그만하기` : html`<${Play} size=${18} />시작`}
        </button>
      </div>

      <${PianoKeys}
        low=${low}
        high=${high}
        pressed=${pressed}
        hints=${showHints || phase === 'demo' ? hints : NO_HINTS}
        flash=${flash}
        names=${keyNames}
        slim=${midi.status === 'connected'}
      />

      ${sheet &&
      html`
        <${Sheet}
          title="연습 설정"
          onClose=${() => setSheet(false)}
          footer=${html`<button type="button" class="btn primary" onClick=${() => setSheet(false)}>악보로 돌아가기</button>`}
        >
          <div class="field"><h3>방식</h3><${Choice} label="방식" value=${mode} options=${MODES} onChange=${(v) => change({ mode: v })} /></div>
          ${hasBoth && html`<div class="field"><h3>손</h3><${Choice} label="손" value=${hands} options=${HANDS} onChange=${(v) => change({ hands: v })} /></div>`}
          ${mode === 'tempo' && html`<div class="field"><h3>빠르기</h3><${Choice} label="빠르기" value=${speed} options=${SPEEDS} onChange=${(v) => change({ speed: v })} /></div>`}
          <p class="soft-text">${about}</p>
          ${range && html`<button type="button" class="btn plain" onClick=${() => change({ range: null })}>처음부터 치기</button>`}
          <div class="rows">
            <${Switch} label="메트로놈" note="박자 맞추기에서 들려요" checked=${metronome} onChange=${(v) => store.set({ metronome: v })} />
            <${Switch} label="다음 건반 표시" checked=${showHints} onChange=${(v) => store.set({ hints: v })} />
            <${Switch} label="건반에 계이름 표시" checked=${keyNames} onChange=${(v) => store.set({ keyNames: v })} />
            <${Switch} label="악보 크게 보기" checked=${largeScore} onChange=${(v) => store.set({ largeScore: v })} />
          </div>
        <//>
      `}

      ${result &&
      html`<${Result}
        result=${result}
        piece=${piece}
        timeline=${timeline}
        states=${states}
        label=${label}
        step=${step}
        nextPiece=${nextPiece}
        onRetry=${start}
        onNext=${goNext}
        onDrill=${drill}
        onSlower=${mode === 'tempo' && speed > 0.6 ? () => change({ speed: 0.6 }) : null}
        onFull=${() => change({ range: null })}
        onClose=${onClose}
      />`}
    </div>
  `;
}
