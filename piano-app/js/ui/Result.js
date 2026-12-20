// 연주가 끝난 뒤의 결과: 점수, 판정, 선생님 한마디, 포도알.

import { html, useEffect, useRef } from '../lib.js';
import { PASS_SCORE } from '../engine/graders.js';
import { Grapes } from './Grapes.js';
import { LogoMark } from './icons.js';

const TEMPO_TALLY = [
  ['perfect', '정확', 'ok'],
  ['good', '좋음', 'ok'],
  ['early', '빠름', 'off'],
  ['late', '늦음', 'off'],
  ['miss', '놓침', 'miss'],
  ['wrong', '다른 건반', 'miss'],
];
const WAIT_TALLY = [
  ['ok', '한 번에', 'ok'],
  ['corrected', '고쳐서', 'off'],
  ['wrong', '다른 건반', 'miss'],
];

export function Result({ result, piece, onRetry, onBack }) {
  const { score, passed, note, grapesBefore, grapesAfter } = result;
  const tempo = score.mode === 'tempo';
  const earned = grapesAfter > grapesBefore;
  const retryRef = useRef(null);

  useEffect(() => {
    retryRef.current?.focus();
  }, []);

  let grapeTitle;
  let grapeText = `지금까지 포도알 ${grapesAfter} / 10`;
  if (earned) grapeTitle = '포도알 하나를 채웠어요';
  else if (!tempo) {
    grapeTitle = '기다림은 음을 익히는 연습이에요';
    grapeText = `포도알은 박자 맞추기에서 ${PASS_SCORE}점을 넘으면 받아요.`;
  } else if (passed) grapeTitle = '포도송이를 다 채운 곡이에요';
  else grapeTitle = `${PASS_SCORE}점을 넘으면 포도알을 받아요`;

  return html`
    <div class="sheet-backdrop">
      <section class="sheet" role="dialog" aria-modal="true" aria-labelledby="result-title">
        <div class="sheet-body">
          <header class="result-head">
            <div>
              <p class="label">${piece.title} · ${tempo ? `박자 맞추기 ${Math.round(result.speed * 100)}%` : '기다림'}</p>
              <h2 id="result-title"><span class="score-num">${score.total}</span>점</h2>
            </div>
            ${passed && html`<div class="seal" aria-label="통과">참<br />잘했어요</div>`}
          </header>

          <dl class="subscores">
            <div><dt>음정</dt><dd>${score.pitch}</dd></div>
            <div><dt>박자</dt><dd>${tempo ? score.rhythm : '–'}</dd></div>
            <div><dt>음표</dt><dd>${score.noteCount}</dd></div>
          </dl>

          <ul class="tally">
            ${(tempo ? TEMPO_TALLY : WAIT_TALLY).map(
              ([key, label, tone]) =>
                html`<li class=${`${tone} ${score.counts[key] ? '' : 'zero'}`}>${label} <b>${score.counts[key]}</b></li>`,
            )}
          </ul>

          <div class="teacher">
            ${LogoMark}
            <div class="teacher-bubble">
              <p class="teacher-name">선생님 한마디</p>
              <p class="teacher-note">${note.praise} ${note.fix}</p>
              <p class="teacher-note next">${note.next}</p>
            </div>
          </div>

          <div class="grape-row">
            <${Grapes} filled=${grapesAfter} fresh=${earned ? grapesAfter - 1 : -1} size=${54} />
            <p><strong>${grapeTitle}</strong>${grapeText}</p>
          </div>
        </div>

        <footer class="sheet-actions">
          <button type="button" class="btn" onClick=${onBack}>진도 수첩으로</button>
          <button type="button" class="btn primary" ref=${retryRef} onClick=${onRetry}>다시 치기</button>
        </footer>
      </section>
    </div>
  `;
}
