// 악보 그리기. VexFlow(vendor/vexflow.js)로 큰보표를 그리고,
// 채점 결과에 따라 음표 색을 바꾸고, 지금 칠 자리에 막대(커서)를 올린다.

import { html, useRef, useState, useLayoutEffect } from '../lib.js';
import { splitPitch } from '../engine/notation.js';

const INK = '#16171A';
const MUTED = '#868B93';
const STAFF = '#7F848C'; // 오선
const TEXT_FONT = 'Pretendard Variable, Pretendard, sans-serif';
const SYSTEM_HEIGHT = 226; // 큰보표 한 줄의 높이
const BASS_OFFSET = 92; // 높은음자리표 줄에서 낮은음자리표 줄까지
const LEFT = 20;
const RIGHT = 8;
const WHOLE_MEASURE_REST = { 4: 'w', 3: 'hd', 2: 'h', 1: 'q' };
const STATE_CLASSES = ['st-ok', 'st-off', 'st-miss', 'st-now', 'dim'];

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
 * scale = 악보 크기 비율(폰에서는 조금 줄인다). 그릴 때는 줄이기 전의 크기로 계산하고, 화면에 놓을 때 비율을 곱한다.
 */
function drawScore(host, piece, timeline, cssWidth, scale) {
  const VF = window.Vex.Flow;
  host.innerHTML = '';
  const width = Math.floor(cssWidth / scale);

  const perLine = Math.max(1, Math.min(4, Math.floor((width - 84) / 128)));
  const systemCount = Math.ceil(timeline.measureCount / perLine);
  const height = systemCount * SYSTEM_HEIGHT + 8;

  const renderer = new VF.Renderer(host, VF.Renderer.Backends.SVG);
  renderer.resize(cssWidth, Math.ceil(height * scale));
  const ctx = renderer.getContext();
  ctx.scale(scale, scale);
  ctx.setFillStyle(INK);
  ctx.setStrokeStyle(INK);

  const timeSig = `${piece.time[0]}/${piece.time[1]}`;
  const notes = new Map(); // 음표 key → { el, x, system }
  const Connector = VF.StaveConnector;

  for (let system = 0; system < systemCount; system++) {
    const y = system * SYSTEM_HEIGHT;
    const head = system === 0 ? 76 : 48; // 음자리표(+박자표)가 차지하는 폭
    const measureWidth = (width - LEFT - RIGHT - head) / perLine;
    let x = LEFT;

    for (let slot = 0; slot < perLine; slot++) {
      const m = system * perLine + slot;
      if (m >= timeline.measureCount) break;
      const first = slot === 0;
      const last = m === timeline.measureCount - 1;
      const w = measureWidth + (first ? head : 0);

      const treble = new VF.Stave(x, y, w, { fill_style: STAFF });
      const bass = new VF.Stave(x, y + BASS_OFFSET, w, { fill_style: STAFF });
      if (first) {
        treble.addClef('treble');
        bass.addClef('bass');
        if (system === 0) {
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

      // 마디 번호 (선생님 한마디가 "3마디"처럼 짚어 주기 때문에 모든 마디에 적는다)
      ctx.save();
      ctx.setFont(TEXT_FONT, 10.5, '500');
      ctx.setFillStyle(MUTED);
      ctx.fillText(String(m + 1), x + 3, y + 33);
      ctx.restore();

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
        notes.set(spec.key, { el, x: vf.getAbsoluteX(), system });
      }
      x += w;
    }
  }
  return { notes, height: Math.ceil(height * scale), scale };
}

/**
 * @param {{
 *   piece: object, timeline: object,
 *   states: Record<string, 'ok'|'off'|'miss'>,  음표 key → 채점 결과
 *   current: string[],                           지금 칠 음표들의 key
 *   dimHand: 'rh'|'lh'|null,                     연습하지 않는 손(흐리게)
 *   scale?: number                               악보 크기 비율
 * }} props
 */
export function ScoreView({ piece, timeline, states, current, dimHand, scale = 1 }) {
  const wrapRef = useRef(null);
  const hostRef = useRef(null);
  const cursorRef = useRef(null);
  const drawn = useRef(null);
  const lastSystem = useRef(-1);
  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(SYSTEM_HEIGHT);
  const [fontsReady, setFontsReady] = useState(false);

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
    const measure = () => setWidth(Math.max(280, Math.floor(wrap.clientWidth)));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(wrap);
    return () => observer.disconnect();
  }, []);

  const paint = () => {
    if (!drawn.current) return;
    for (const [key, note] of drawn.current.notes) {
      if (!note.el) continue;
      note.el.classList.remove(...STATE_CLASSES);
      if (states[key]) note.el.classList.add(`st-${states[key]}`);
      else if (current.includes(key)) note.el.classList.add('st-now');
      if (dimHand && key.split(':')[1] === dimHand) note.el.classList.add('dim');
    }
  };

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
    cursor.style.transform = `translate(${Math.round((anchor.x - 7) * k)}px, ${Math.round((anchor.system * SYSTEM_HEIGHT + 30) * k)}px) scale(${k})`;
    if (anchor.system !== lastSystem.current) {
      lastSystem.current = anchor.system;
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      wrapRef.current.scrollTo({ top: Math.max(0, (anchor.system * SYSTEM_HEIGHT - 4) * k), behavior: calm ? 'auto' : 'smooth' });
    }
  };

  useLayoutEffect(() => {
    if (!width) return;
    drawn.current = drawScore(hostRef.current, piece, timeline, width, scale);
    setHeight(drawn.current.height);
    lastSystem.current = -1;
    paint();
    placeCursor();
  }, [piece, timeline, width, scale, fontsReady]);

  useLayoutEffect(paint, [states, current, dimHand]);
  useLayoutEffect(placeCursor, [current]);

  return html`
    <div class="score-wrap" ref=${wrapRef}>
      <div class="score-paper" style=${`height:${height}px`}>
        <div class="score-svg" ref=${hostRef} role="img" aria-label=${`${piece.title} 악보`}></div>
        <div class="score-cursor" ref=${cursorRef} hidden aria-hidden="true"></div>
      </div>
    </div>
  `;
}
