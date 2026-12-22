// 연주 결과: 점수, 코멘트 하나, 마디별 정확도와 그 마디의 악보, 다음 행동.

import { html, useEffect, useRef, useState } from '../lib.js';
import { PASS_SCORE } from '../engine/graders.js';
import { store } from '../store.js';
import { Cover, IconButton } from './parts.js';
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

function verdict({ score, passed, pieceDone, range }) {
  if (range) return '구간 연습';
  if (pieceDone) return '모든 단계를 끝냈어요';
  if (score.mode === 'wait') return '단계 완료';
  return passed ? '단계 완료' : `${PASS_SCORE}점부터 완료`;
}

export function Result({ result, piece, timeline, states, label, step, nextPiece, onRetry, onNext, onDrill, onFull, onClose }) {
  const { score, note, range } = result;
  const shown = useCountUp(score.total);
  const ref = useRef(null);
  useEffect(() => ref.current.focus({ preventScroll: true }), []);

  const bars = score.measures;
  const low = bars.find((b) => b.measure === score.worstMeasure?.measure) || bars[0];
  const weak = low.accuracy < 0.95 ? low : null;
  const [picked, setPicked] = useState(low.measure);
  // 고른 마디와 바로 앞 마디를 보여 준다. 아래의 「○~○마디만 다시 치기」와 같은 구간이다.
  const from = Math.max(0, picked - 1);
  const only = { from, to: Math.min(timeline.measureCount - 1, from + 1) };

  const { next } = store.progress(piece);
  let forward = null;
  if (range) forward = ['처음부터 치기', onFull];
  else if (next && next !== step) forward = [`${piece.steps.indexOf(next) + 1}단계 시작`, onNext];
  else if (!next && nextPiece) forward = ['다음 곡으로', onNext];

  const rates =
    score.rhythm != null
      ? [['음정', score.pitch], ['박자', score.rhythm]]
      : [['한 번에 맞힌 음', Math.round((score.counts.ok / score.noteCount) * 100), `${score.counts.ok} / ${score.noteCount}`]];

  return html`
    <section class="split result" role="dialog" aria-modal="true" aria-label="연주 결과" tabindex="-1" ref=${ref}>
      <div class=${`cover-top on-cover t-${piece.cover}`}>
        <${Cover} name=${piece.cover} />
        <${IconButton} label="닫기" class="float" onClick=${onClose}><${Close} size=${22} /><//>
      </div>

      <div class="split-sheet">
        <header class="split-head"><h1>${piece.title}</h1><p>${label.title} · ${verdict(result)}</p></header>

        <div class="score-line">
          <p class="big-score" aria-label=${`${score.total}점`}><span aria-hidden="true">${shown}</span><small aria-hidden="true">점</small></p>
          <dl>
            ${rates.map(([name, value, text]) => html`<div><dt>${name}</dt><dd>${text || value}</dd><i aria-hidden="true"><b style=${`width:${value}%`}></b></i></div>`)}
          </dl>
        </div>

        <section class="note"><h2>${note.title}</h2><p>${note.detail}</p></section>

        ${bars.length > 1 &&
        html`
          <section class="accuracy">
            <h3>마디별 정확도</h3>
            <div class="bars">
              ${bars.map((bar) => {
                const percent = Math.round(bar.accuracy * 100);
                const mark = bar === weak || bar.measure % 4 === 0;
                return html`
                  <button type="button" class=${bar === weak ? 'low' : ''} aria-pressed=${bar.measure === picked} aria-label=${`${bar.measure + 1}마디 ${percent}점`} onClick=${() => setPicked(bar.measure)}>
                    <em>${bar === weak || bar.measure === picked ? percent : ''}</em>
                    <i><b style=${`height:${Math.max(3, percent)}%`}></b></i>
                    <small>${mark && !(weak && bar !== weak && Math.abs(bar.measure - weak.measure) === 1) ? bar.measure + 1 : ''}</small>
                  </button>
                `;
              })}
            </div>
          </section>
          <${ScoreView} piece=${piece} timeline=${timeline} states=${states} scale=${0.86} only=${only} />
        `}
        ${weak && !range && html`<div class="drill"><button type="button" class="btn outline" onClick=${() => onDrill(weak.measure)}><${Repeat} size=${18} />${weak.measure > 0 ? `${weak.measure}~${weak.measure + 1}` : 1}마디만 다시 치기</button></div>`}
      </div>

      <footer class="dock">
        <button type="button" class=${`btn ${forward && (result.passed || range) ? 'outline' : 'primary'}`} onClick=${onRetry}><${Retry} size=${18} />다시 치기</button>
        ${forward && html`<button type="button" class=${`btn ${result.passed || range ? 'primary' : 'outline'}`} onClick=${forward[1]}>${forward[0]}</button>`}
      </footer>
    </section>
  `;
}
