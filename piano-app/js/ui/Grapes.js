// 포도알 연습판: 통과한 연주 한 번에 포도알 하나. 열 개를 채우면 그 곡은 끝.
// 가는 선으로 그린 고리 열 개가 포도송이 모양으로 놓이고, 채운 만큼 속이 찬다.

import { html } from '../lib.js';

const ROWS = [4, 3, 2, 1];
const RADIUS = 11;
const STEP_X = 26;
const STEP_Y = 22.5;

const POSITIONS = ROWS.flatMap((count, row) => {
  const startX = 53 - ((count - 1) * STEP_X) / 2;
  return Array.from({ length: count }, (_, i) => [startX + i * STEP_X, 34 + row * STEP_Y]);
});

/**
 * @param {{filled: number, fresh?: number, size?: number}} props
 *   fresh = 방금 채운 포도알의 번호(0부터). 그 알만 움직인다.
 */
export function Grapes({ filled = 0, fresh = -1, size = 64 }) {
  return html`
    <svg
      class="grapes"
      viewBox="0 0 106 116"
      width=${size}
      height=${Math.round((size * 116) / 106)}
      role="img"
      aria-label=${`포도알 열 개 중 ${filled}개 채움`}
    >
      <path class="grapes-stem" d="M53 21 C53 13 57 7 65 3" />
      ${POSITIONS.map(
        ([x, y], i) => html`
          <g class=${`grape${i < filled ? ' on' : ''}${i === fresh ? ' fresh' : ''}`}>
            <circle cx=${x} cy=${y} r=${RADIUS} />
          </g>
        `,
      )}
    </svg>
  `;
}

/** 진도 수첩 한 줄에 들어가는 작은 표시: 점 열 개 */
export function GrapeDots({ filled = 0 }) {
  return html`
    <svg class="grape-dots" viewBox="0 0 76 6" width="76" height="6" role="img" aria-label=${`포도알 ${filled}개`}>
      ${Array.from({ length: 10 }, (_, i) => html`<circle class=${i < filled ? 'on' : ''} cx=${3 + i * 7.78} cy="3" r="2.5" />`)}
    </svg>
  `;
}
