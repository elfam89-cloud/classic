// 곡 상세: 표지, 악보 첫 마디, 이 곡의 포인트, 연습 단계.

import { html, useMemo } from '../lib.js';
import { describeStep } from '../data/pieces.js';
import { buildTimeline } from '../engine/timeline.js';
import { store } from '../store.js';
import { stepNow } from './Home.js';
import { Cover, IconButton } from './parts.js';
import { ScoreView } from './ScoreView.js';
import { Back, Check, Play, Speaker } from './icons.js';

const OPENING = { from: 0, to: 3 };

export function PiecePage({ piece, onBack, onStart, onListen }) {
  const timeline = useMemo(() => buildTimeline(piece), [piece]);
  const progress = store.progress(piece);
  const saved = store.piece(piece.id).steps;
  const now = stepNow(piece, progress);

  return html`
    <div class="split piece">
      <div class=${`cover-top t-${piece.cover}`}>
        <${Cover} name=${piece.cover} />
        <${IconButton} label="뒤로" class="float" onClick=${onBack}><${Back} size=${22} /><//>
      </div>

      <div class="split-sheet">
        <header class="split-head">
          <h1>${piece.title}</h1>
          <p>${piece.origin} · 다장조 · ${piece.time.join('/')} · ${timeline.measureCount}마디</p>
        </header>

        <${ScoreView} piece=${piece} timeline=${timeline} scale=${0.8} only=${OPENING} strip=${true} />

        <section class="point">
          <h2>이 곡의 포인트</h2>
          <p class="goal">${piece.lesson.goal}</p>
          <ul>${piece.lesson.points.map((point) => html`<li>${point}</li>`)}</ul>
        </section>

        <section class="step-sec">
          <h2>연습 단계</h2>
          <ol class="step-list">
            ${piece.steps.map((step, i) => {
              const { title, meta } = describeStep(piece, step);
              const passed = !!saved[step.id]?.passed;
              const current = step === now.step && !progress.complete;
              const best = saved[step.id]?.best;
              const state = passed ? (step.mode === 'tempo' ? `${best}점` : '완료') : best != null && step.mode === 'tempo' ? `최고 ${best}점` : meta;
              return html`
                <li class=${passed ? 'done' : current ? 'now' : ''}>
                  <button type="button" onClick=${() => onStart(piece.id, step.id)} aria-current=${current ? 'step' : null}>
                    <span class="step-no">${passed ? html`<span class="sr-only">${i + 1}단계${step.mode === 'tempo' ? ' 완료' : ''}</span><${Check} size=${14} />` : i + 1}</span>
                    <b>${title}</b>
                    <small>${state}</small>
                  </button>
                </li>
              `;
            })}
          </ol>
        </section>

        ${piece.story && html`<section class="story"><h2>곡 이야기</h2><p>${piece.story}</p></section>`}
      </div>

      <footer class="dock">
        <button type="button" class="btn outline" onClick=${() => onListen(piece.id)}><${Speaker} size=${20} />들어 보기</button>
        <button type="button" class="btn primary" onClick=${() => onStart(piece.id, now.step.id)}>
          <${Play} size=${18} />${progress.complete ? '다시 치기' : `${now.number}단계 시작`}
        </button>
      </footer>
    </div>
  `;
}
