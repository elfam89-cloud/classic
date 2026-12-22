// 연주 결과: 점수, 코멘트 하나, 마디별 정확도와 그 마디의 악보, 다음 행동.

import { html, useEffect, useRef, useState } from '../lib.js';
import { PASS_SCORE } from '../engine/graders.js';
import { barName, rangeName } from '../engine/notation.js';
import { store } from '../store.js';
import { Cover, IconButton, useDialog } from './parts.js';
import { ScoreView } from './ScoreView.js';
import { Close, Retry, Repeat } from './icons.js';

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function useCountUp(target) {
  const [value, setValue] = useState(() => (calm() ? target : 0));
  useEffect(() => {
    if (calm()) return undefined;
    const begin = performance.now();
    let raf = 0;
    const tick = (now) => {
      const k = Math.min(1, (now - begin) / 700);
      setValue(Math.round(target * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    // 화면이 가려져 애니메이션이 멈추는 환경에서도 점수는 반드시 맞게 보여 준다.
    const safety = setTimeout(() => setValue(target), 900);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(safety);
    };
  }, [target]);
  return value;
}

/** 맨 위 제목과 그 아래 한 줄. 단계를 끝냈으면 그 소식이 제목이 된다. */
function headline({ result, piece, step, label }) {
  const { passed, pieceDone, range } = result;
  if (range) return [piece.title, `${label.title}, 구간 연습`];
  if (!step) return [piece.title, `${label.title}, 자유 연습`];
  if (!passed) return [piece.title, `${label.title}, ${PASS_SCORE}점 이상이면 완료`];
  return [pieceDone ? '모든 단계 완료' : `${piece.steps.indexOf(step) + 1}단계 완료`, `${piece.title}, ${label.title}`];
}

const SIGNS = {
  ok: html`<circle cx="6" cy="6" r="4" />`,
  off: html`<path d="M1.5 10l4.5-8 4.5 8z" />`,
  miss: html`<path d="M2 2l8 8m0-8l-8 8" />`,
};

/** 악보 발췌 위의 색 설명. 지금 보이는 마디에 있는 것만 적는다. */
function Key({ mode, present }) {
  const names = { ok: '맞음', off: mode === 'wait' ? '다시 찾은 음' : '박자가 어긋난 음', miss: '놓친 음' };
  return html`
    <p class="key-line">
      ${['ok', 'off', 'miss'].filter((s) => present.has(s)).map((s) => html`<span class=${s}><svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">${SIGNS[s]}</svg>${names[s]}</span>`)}
    </p>
  `;
}

export function Result({ result, piece, timeline, states, label, step, nextPiece, onRetry, onNext, onDrill, onSlower, onFull, onClose }) {
  const { score, note, range } = result;
  const shown = useCountUp(score.total);
  const ref = useRef(null);
  useDialog(ref, onClose);

  const bars = score.measures;
  const low = bars.find((b) => b.measure === score.worstMeasure?.measure) || bars[0];
  const weak = low.accuracy < 0.95 ? low : null;
  const [picked, setPicked] = useState(low.measure);
  // 고른 마디와 바로 앞 마디를 보여 준다. 아래의 「다시 치기」와 같은 구간이다. 구간 연습이면 그 구간을 그대로 보여 준다.
  const from = range ? range.from : Math.max(0, picked - 1);
  const only = { from, to: range ? range.to : Math.min(timeline.measureCount - 1, from + 1) };

  const present = new Set(
    Object.entries(states).filter(([key]) => Number(key.split(':')[0]) >= only.from && Number(key.split(':')[0]) <= only.to).map(([, state]) => state),
  );

  // 막대가 좁아서, 손가락을 대고 옆으로 밀어도 고를 수 있게 한다.
  // 위아래로 미는 것은 화면을 넘기는 동작이므로 건드리지 않는다. 가볍게 누르는 것은 막대의 onClick이 받는다.
  const grab = useRef(null);
  const slide = (e) => {
    if (e.type === 'pointerdown') {
      grab.current = { x: e.clientX, y: e.clientY };
      return;
    }
    if (!e.buttons || !grab.current) return;
    const dx = Math.abs(e.clientX - grab.current.x);
    if (dx < 6 || dx < Math.abs(e.clientY - grab.current.y)) return;
    const middle = (el) => { const box = el.getBoundingClientRect(); return Math.abs(box.left + box.width / 2 - e.clientX); };
    const near = [...e.currentTarget.children].reduce((a, b) => (middle(b) < middle(a) ? b : a));
    setPicked(bars[[...e.currentTarget.children].indexOf(near)].measure);
  };

  const [title, line] = headline({ result, piece, step, label });
  const { next } = store.progress(piece);
  let forward = null;
  if (range) forward = ['처음부터 치기', onFull];
  else if (!result.passed && onSlower) forward = ['천천히 치기', onSlower];
  else if (next && next !== step) forward = [`${piece.steps.indexOf(next) + 1}단계 시작`, onNext];
  else if (!next) forward = nextPiece ? ['다음 곡으로', onNext] : ['연습 마치기', onClose];

  const rates =
    score.rhythm != null
      ? [['맞힌 음', score.pitch], ['박자', score.rhythm]]
      : [['한 번에 맞힌 음', Math.round((score.counts.ok / score.noteCount) * 100), `${score.counts.ok} / ${score.noteCount}`]];

  return html`
    <section class="split result" role="dialog" aria-modal="true" aria-label="연주 결과" tabindex="-1" ref=${ref}>
      <div class=${`cover-top on-cover t-${piece.cover}`}>
        <${Cover} name=${piece.cover} />
        <${IconButton} label="닫기" class="float" onClick=${onClose}><${Close} size=${22} /><//>
      </div>

      <div class="split-sheet">
        <header class="split-head"><h1>${title}</h1><p>${line}</p></header>

        <div class="score-line">
          <p class="big-score"><span class="sr-only">${score.total}점</span><span aria-hidden="true">${shown}</span><small aria-hidden="true">점</small></p>
          <dl>
            ${rates.map(([name, value, text]) => html`<div><dt>${name}</dt><dd>${text || value}</dd><i aria-hidden="true"><b style=${`width:${value}%`}></b></i></div>`)}
          </dl>
        </div>

        <section class="note"><h2>${note.title}</h2><p>${note.detail}</p></section>

        ${bars.length > 1 &&
        html`
          <section class="accuracy">
            <h3>마디별 정확도</h3>
            <div class=${`bars ${score.mode}`} onPointerDown=${slide} onPointerMove=${slide}>
              ${bars.map((bar) => {
                const percent = Math.round(bar.accuracy * 100);
                const chosen = bar === weak || bar.measure === picked;
                const number = chosen || (bar.measure % 4 === 0 && ![weak?.measure, picked].some((m) => Math.abs(bar.measure - m) === 1));
                return html`
                  <button type="button" class=${bar === weak ? 'low' : ''} aria-pressed=${bar.measure === picked} aria-label=${`${barName(bar.measure)} ${percent}점`} onClick=${() => setPicked(bar.measure)}>
                    <em>${chosen ? percent : ''}</em>
                    <i><b style=${`height:${Math.max(3, percent)}%`}></b></i>
                    <small>${number ? bar.measure + 1 : ''}</small>
                  </button>
                `;
              })}
            </div>
          </section>
          <${Key} mode=${score.mode} present=${present} />
          <${ScoreView} piece=${piece} timeline=${timeline} states=${states} scale=${0.86} only=${only} />
        `}
        ${weak && !range && html`<div class="drill"><button type="button" class="btn outline" onClick=${() => onDrill(weak.measure)}><${Repeat} size=${18} />${rangeName({ from: Math.max(0, weak.measure - 1), to: weak.measure })} 다시 치기</button></div>`}
      </div>

      <footer class="dock">
        <button type="button" class=${`btn ${forward && (result.passed || range) ? 'outline' : 'primary'}`} onClick=${onRetry}><${Retry} size=${18} />다시 치기</button>
        ${forward && html`<button type="button" class=${`btn ${result.passed || range ? 'primary' : 'outline'}`} onClick=${forward[1]}>${forward[0]}</button>`}
      </footer>
    </section>
  `;
}
