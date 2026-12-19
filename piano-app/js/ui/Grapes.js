// 포도알 연습판: 통과한 연주 한 번에 포도알 하나. 열 개를 채우면 그 곡은 끝.

import { html } from '../lib.js';

const ROWS = [4, 3, 2, 1];
const RADIUS = 13;
const STEP_X = 27;
const STEP_Y = 23.5;

const POSITIONS = ROWS.flatMap((count, row) => {
  const startX = 66 - ((count - 1) * STEP_X) / 2;
  return Array.from({ length: count }, (_, i) => [startX + i * STEP_X, 46 + row * STEP_Y]);
});

/**
 * @param {{filled: number, fresh?: number, size?: number}} props
 *   fresh = 방금 색칠된 포도알의 번호(0부터). 그 알만 움직인다.
 */
export function Grapes({ filled = 0, fresh = -1, size = 132 }) {
  return html`
    <svg
      class="grapes"
      viewBox="0 0 132 136"
      width=${size}
      height=${Math.round((size * 136) / 132)}
      role="img"
      aria-label=${`포도알 열 개 중 ${filled}개 색칠됨`}
    >
      <path class="grapes-stem" d="M66 31 C66 21 70 13 79 8" />
      <path class="grapes-leaf" d="M70 25 C80 7 104 9 109 26 C95 35 80 34 70 25 Z" />
      ${POSITIONS.map(
        ([x, y], i) => html`
          <g class=${`grape${i < filled ? ' on' : ''}${i === fresh ? ' fresh' : ''}`}>
            <circle cx=${x} cy=${y} r=${RADIUS} />
            <circle class="grape-shine" cx=${x - 4.5} cy=${y - 4.5} r="3" />
          </g>
        `,
      )}
    </svg>
  `;
}

/** 진도 수첩 한 줄에 들어가는 작은 포도알 표시 (5개씩 두 줄) */
export function GrapeDots({ filled = 0 }) {
  return html`
    <svg class="grape-dots" viewBox="0 0 58 22" width="58" height="22" role="img" aria-label=${`포도알 ${filled}개`}>
      ${Array.from({ length: 10 }, (_, i) => {
        const x = 5 + (i % 5) * 12;
        const y = 5 + Math.floor(i / 5) * 12;
        return html`<circle class=${i < filled ? 'on' : ''} cx=${x} cy=${y} r="4" />`;
      })}
    </svg>
  `;
}
