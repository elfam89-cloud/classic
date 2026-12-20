// 포도알 연습판: 통과한 연주 한 번에 포도알 하나. 열 개를 채우면 그 곡은 끝.
// 동그란 스티커 열 장을 붙여 가는 느낌으로, 채운 알은 노랗게 칠한다.

import { html } from '../lib.js';

const ROWS = [4, 3, 2, 1];
const RADIUS = 11.5;
const STEP_X = 26;
const STEP_Y = 22.5;

const POSITIONS = ROWS.flatMap((count, row) => {
  const startX = 53 - ((count - 1) * STEP_X) / 2;
  return Array.from({ length: count }, (_, i) => [startX + i * STEP_X, 34 + row * STEP_Y]);
});

/**
 * 포도송이 모양. 결과 창처럼 포도알을 받은 순간을 보여 줄 때 쓴다.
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
      <path class="grapes-stem" d="M53 20 C53 13 57 7 64 4" />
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

/** 한 줄로 늘어놓은 포도알 열 개. size = 'lg'(오늘의 연습 카드) | 'sm'(곡 목록 한 줄) */
export function GrapeRow({ filled = 0, size = 'sm' }) {
  return html`
    <span class=${`grape-row10 ${size}`} role="img" aria-label=${`포도알 열 개 중 ${filled}개 채움`}>
      ${Array.from({ length: 10 }, (_, i) => html`<i class=${i < filled ? 'on' : ''}></i>`)}
    </span>
  `;
}
