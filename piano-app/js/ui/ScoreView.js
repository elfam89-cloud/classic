// 악보 그리기. VexFlow(vendor/vexflow.js)로 큰보표를 그리고,
// 채점 결과에 따라 음표 색을 바꾸고, 지금 칠 자리에 막대(커서)를 올린다.

import { html, useRef, useState, useLayoutEffect } from '../lib.js';
import { splitPitch } from '../engine/notation.js';

const INK = '#141414';
const MUTED = '#767673';
const STAFF = '#8E8E8A'; // 오선
const TEXT_FONT = 'Dasi Sans, sans-serif';
const SYSTEM_HEIGHT = 206; // 큰보표 한 줄의 높이
const BASS_OFFSET = 92; // 높은음자리표 줄에서 낮은음자리표 줄까지
const LEFT = 20;
const RIGHT = 8;
const WHOLE_MEASURE_REST = { 4: 'w', 3: 'hd', 2: 'h', 1: 'q' };
const NONE = {};
const NOTHING = [];
const STATE_CLASSES = ['st-ok', 'st-off', 'st-miss', 'st-now', 'dim'];

// 악보 그리는 도구(vexflow.js)는 크기가 커서 필요할 때 한 번만 불러온다.
let loading = null;
export function loadVex() {
  if (window.Vex?.Flow) return Promise.resolve();
  loading ??= new Promise((ok, fail) => {
    const script = document.createElement('script');
    script.src = 'vendor/vexflow.js';
    script.onload = ok;
    script.onerror = () => {
      loading = null;
      script.remove();
      fail(new Error('vexflow'));
    };
    document.head.append(script);
  });
  return loading;
}

function buildNotes(VF, specs, clef, restBeats) {
  if (!specs) {
    const dur = WHOLE_MEASURE_REST[restBeats] || 'w';
    const rest = new VF.StaveNote({ keys: [clef === 'treble' ? 'd/5' : 'f/3'], duration: `${dur}r`, clef, align_center: true });
    return [{ vf: rest, spec: null }];
  }
  return specs.map((spec) => {
    let keys;
    if (spec.rest) keys = [clef === 'treble' ? 'b/4' : 'd/3'];
    else keys = spec.names.map((name) => { const p = splitPitch(name); return `${p.letter}${p.accidental}/${p.octave}`; });

    const note = new VF.StaveNote({ keys, duration: spec.dur + (spec.rest ? 'r' : ''), clef, auto_stem: true });
    if (spec.dur.endsWith('d')) VF.Dot.buildAndAttach([note], { all: true });
    if (!spec.rest) {
      spec.names.forEach((name, i) => {
        const { accidental } = splitPitch(name);
        if (accidental) note.addModifier(new VF.Accidental(accidental), i);
      });
    }
    if (spec.finger) {
      const justify = clef === 'treble' ? VF.Annotation.VerticalJustify.TOP : VF.Annotation.VerticalJustify.BOTTOM;
      const finger = new VF.Annotation(spec.finger).setVerticalJustification(justify);
      finger.setFont(TEXT_FONT, 11, '600');
      note.addModifier(finger, 0);
    }
    return { vf: note, spec };
  });
}

/**
 * 악보를 그리고, 각 음표의 위치와 SVG 요소를 돌려준다.
 * scale = 악보 크기 비율. 그릴 때는 줄이기 전의 크기로 계산하고, 화면에 놓을 때 비율을 곱한다.
 * only = 이 마디들만 그린다. strip = 줄을 바꾸지 않고 한 줄로 길게 그린다(미리보기).
 */
function drawScore(host, piece, timeline, cssWidth, { scale, only, strip }) {
  const VF = window.Vex.Flow;
  host.innerHTML = '';
  const start = only ? only.from : 0;
  const measureCount = only ? only.to - only.from + 1 : timeline.measureCount;
  const width = Math.max(strip ? LEFT + RIGHT + 76 + measureCount * 138 : 0, Math.floor(cssWidth / scale));
  if (strip) cssWidth = Math.ceil(width * scale);

  const perLine = strip ? measureCount : Math.max(1, Math.min(4, measureCount, Math.floor((width - 84) / (width < 480 ? 128 : 165))));
  const systemCount = Math.ceil(measureCount / perLine);
  const height = systemCount * SYSTEM_HEIGHT + 8;

  const renderer = new VF.Renderer(host, VF.Renderer.Backends.SVG);
  renderer.resize(cssWidth, Math.ceil(height * scale));
  const ctx = renderer.getContext();
  ctx.scale(scale, scale);
  ctx.setFillStyle(INK);
  ctx.setStrokeStyle(INK);

  const timeSig = `${piece.time[0]}/${piece.time[1]}`;
  const notes = new Map(); // 음표 key → { el, x, system, measure }
  const Connector = VF.StaveConnector;

  for (let system = 0; system < systemCount; system++) {
    const y = system * SYSTEM_HEIGHT;
    const head = system === 0 && start === 0 ? 76 : 48; // 음자리표(+박자표)가 차지하는 폭
    const measureWidth = (width - LEFT - RIGHT - head) / perLine;
    let x = LEFT;

    for (let slot = 0; slot < perLine; slot++) {
      const index = system * perLine + slot;
      if (index >= measureCount) break;
      const m = start + index;
      const first = slot === 0;
      const last = m === timeline.measureCount - 1;
      const w = measureWidth + (first ? head : 0);

      const treble = new VF.Stave(x, y, w, { fill_style: STAFF });
      const bass = new VF.Stave(x, y + BASS_OFFSET, w, { fill_style: STAFF });
      if (first) {
        treble.addClef('treble');
        bass.addClef('bass');
        if (m === 0) {
          treble.addTimeSignature(timeSig);
          bass.addTimeSignature(timeSig);
        }
      }
      if (last) {
        treble.setEndBarType(VF.Barline.type.END);
        bass.setEndBarType(VF.Barline.type.END);
      }
      treble.setContext(ctx).draw();
      bass.setContext(ctx).draw();
      if (first) {
        new Connector(treble, bass).setType(Connector.type.BRACE).setContext(ctx).draw();
        new Connector(treble, bass).setType(Connector.type.SINGLE_LEFT).setContext(ctx).draw();
      }
      new Connector(treble, bass)
        .setType(last ? Connector.type.BOLD_DOUBLE_RIGHT : Connector.type.SINGLE_RIGHT)
        .setContext(ctx)
        .draw();

      // 마디 번호. 출판 악보처럼 줄의 첫 마디에만 적는다. 마디마다 적으면 손가락 번호와 헷갈린다.
      if (first) {
        ctx.save();
        ctx.setFont(TEXT_FONT, 11, '500');
        ctx.setFillStyle(MUTED);
        ctx.fillText(String(m + 1), x, y + 22);
        ctx.restore();
      }

      const measure = timeline.measures[m];
      const upper = buildNotes(VF, measure.rh, 'treble', timeline.beatsPerMeasure);
      const lower = buildNotes(VF, measure.lh, 'bass', timeline.beatsPerMeasure);
      const voiceOf = (list) =>
        new VF.Voice({ num_beats: piece.time[0], beat_value: piece.time[1] })
          .setMode(VF.Voice.Mode.SOFT)
          .addTickables(list.map((n) => n.vf));
      const upperVoice = voiceOf(upper);
      const lowerVoice = voiceOf(lower);
      const beams = [
        ...VF.Beam.generateBeams(upper.map((n) => n.vf)),
        ...VF.Beam.generateBeams(lower.map((n) => n.vf)),
      ];

      const startX = Math.max(treble.getNoteStartX(), bass.getNoteStartX());
      treble.setNoteStartX(startX);
      bass.setNoteStartX(startX);
      new VF.Formatter()
        .joinVoices([upperVoice])
        .joinVoices([lowerVoice])
        .format([upperVoice, lowerVoice], Math.max(40, treble.getNoteEndX() - startX - 16));
      upperVoice.draw(ctx, treble);
      lowerVoice.draw(ctx, bass);
      for (const beam of beams) beam.setContext(ctx).draw();

      for (const { vf, spec } of [...upper, ...lower]) {
        if (!spec || spec.rest) continue;
        const el = host.querySelector(`#vf-${vf.getAttribute('id')}`);
        notes.set(spec.key, { el, x: vf.getAbsoluteX(), system, measure: m });
      }
      x += w;
    }
  }
  return { notes, height: Math.ceil(height * scale), width: cssWidth, scale, layer: host.querySelector('svg') };
}

/** 놓친 음에는 ×, 어긋난 음에는 △를 색과 함께 단다. 색을 구별하기 어려운 사람도 알아볼 수 있게. */
function markMisses({ notes, layer }, states) {
  layer.querySelector('.misses')?.remove();
  const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  group.setAttribute('class', 'misses');
  for (const [key, note] of notes) {
    const state = states[key];
    if (state !== 'miss' && state !== 'off') continue;
    const x = note.x + 6;
    const y = note.system * SYSTEM_HEIGHT + (key.split(':')[1] === 'rh' ? 102 : 201);
    const mark = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    mark.setAttribute('d', state === 'miss' ? `M${x - 4} ${y - 4}l8 8m0-8l-8 8` : `M${x - 4.5} ${y + 3.5}l4.5-8 4.5 8z`);
    mark.setAttribute('class', state);
    group.append(mark);
  }
  layer.append(group);
}

/**
 * @param {{
 *   piece: object, timeline: object,
 *   states: Record<string, 'ok'|'off'|'miss'>,  음표 key → 채점 결과
 *   current: string[],                           지금 칠 음표들의 key
 *   dimHand: 'rh'|'lh'|null,                     연습하지 않는 손(흐리게)
 *   scale?: number,                              악보 크기 비율
 *   range?: {from: number, to: number}|null,     이 마디만 연습(나머지는 흐리게)
 *   only?: {from: number, to: number}|null,      이 마디만 그리기(발췌)
 *   fit?: boolean,                               큰보표 한 줄이 악보 칸보다 커지지 않게
 *   strip?: boolean                              한 줄로 길게 그리기(미리보기)
 * }} props
 */
export function ScoreView({ piece, timeline, states = NONE, current = NOTHING, dimHand = null, scale = 1, range = null, only = null, strip = false, fit = false }) {
  const wrapRef = useRef(null);
  const hostRef = useRef(null);
  const cursorRef = useRef(null);
  const drawn = useRef(null);
  const lastSystem = useRef(-1);
  const [width, setWidth] = useState(0);
  const [room, setRoom] = useState(0); // 악보 칸의 높이
  const [vex, setVex] = useState(() => (window.Vex?.Flow ? 'ok' : 'wait'));
  const [height, setHeight] = useState(SYSTEM_HEIGHT);
  const [fontsReady, setFontsReady] = useState(false);

  const load = () => {
    setVex('wait');
    loadVex().then(() => setVex('ok'), () => setVex('fail'));
  };
  useLayoutEffect(() => {
    if (vex !== 'ok') load();
  }, []);

  // 손가락 번호와 마디 번호의 글꼴이 늦게 도착하면 한 번 다시 그린다.
  useLayoutEffect(() => {
    let alive = true;
    document.fonts?.ready.then(() => alive && setFontsReady(true));
    return () => {
      alive = false;
    };
  }, []);

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const measure = () => {
      const style = getComputedStyle(wrap);
      setWidth(Math.max(280, Math.floor(wrap.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight))));
      setRoom(wrap.clientHeight - parseFloat(style.paddingTop));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(wrap);
    return () => observer.disconnect();
  }, []);

  // 한 줄이 칸보다 크면 왼손 악보가 가려지므로 칸 높이에 맞춰 줄인다.
  const zoom = fit && room > 0 ? Math.min(scale, room / SYSTEM_HEIGHT) : scale;

  const paint = () => {
    if (!drawn.current) return;
    for (const [key, note] of drawn.current.notes) {
      if (!note.el) continue;
      note.el.classList.remove(...STATE_CLASSES);
      if (states[key]) note.el.classList.add(`st-${states[key]}`);
      else if (current.includes(key)) note.el.classList.add('st-now');
      const outside = range && (note.measure < range.from || note.measure > range.to);
      if (outside || (dimHand && key.split(':')[1] === dimHand)) note.el.classList.add('dim');
    }
    markMisses(drawn.current, states);
  };

  /** 그 줄이 맨 위에 오는 스크롤 위치. 앞줄의 손가락 번호가 위에 비치지 않을 만큼만 올린다. */
  const topOf = (system) => (system ? parseFloat(getComputedStyle(wrapRef.current).paddingTop) + (system * SYSTEM_HEIGHT + 4) * drawn.current.scale : 0);

  const placeCursor = () => {
    const cursor = cursorRef.current;
    const anchor = drawn.current && current.length ? drawn.current.notes.get(current[0]) : null;
    if (!anchor) {
      cursor.hidden = true;
      lastSystem.current = -1;
      return;
    }
    cursor.hidden = false;
    const k = drawn.current.scale;
    cursor.style.transform = `translate(${Math.round((anchor.x - 9) * k)}px, ${Math.round((anchor.system * SYSTEM_HEIGHT + 8) * k)}px) scale(${k})`;
    if (anchor.system !== lastSystem.current) {
      lastSystem.current = anchor.system;
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      wrapRef.current.scrollTo({ top: topOf(anchor.system), behavior: calm ? 'auto' : 'smooth' });
    }
  };

  useLayoutEffect(() => {
    if (!width || vex !== 'ok') return;
    drawn.current = drawScore(hostRef.current, piece, timeline, width, { scale: zoom, only, strip });
    setHeight(drawn.current.height);
    lastSystem.current = -1;
    paint();
    placeCursor();
  }, [piece, timeline, width, zoom, only?.from, only?.to, strip, fontsReady, vex]);

  useLayoutEffect(paint, [states, current, dimHand, range]);
  useLayoutEffect(placeCursor, [current]);

  // 치기 전에는 칠 자리의 첫 줄이 보이게 한다. 방금 친 표시가 남아 있으면 그 자리에 그대로 둔다.
  useLayoutEffect(() => {
    if (!drawn.current || strip || only || current.length || Object.keys(states).length) return;
    const first = [...drawn.current.notes.values()].find((note) => note.measure === (range?.from ?? 0));
    wrapRef.current.scrollTo({ top: topOf(first?.system || 0) });
  }, [states, current, range]);

  return html`
    <div class=${`score-wrap ${strip ? 'strip' : ''}`} ref=${wrapRef}>
      <div class="score-paper" style=${`height:${height}px${strip && drawn.current ? `;width:${drawn.current.width}px` : ''}`}>
        <div class="score-svg" ref=${hostRef} role="img" aria-label=${`${piece.title} 악보`}></div>
        <div class="score-cursor" ref=${cursorRef} hidden aria-hidden="true"></div>
        ${vex === 'fail' && html`<div class="score-fail" role="alert"><p>악보를 불러오지 못했어요.</p><button type="button" class="btn outline" onClick=${load}>다시 불러오기</button></div>`}
      </div>
    </div>
  `;
}
