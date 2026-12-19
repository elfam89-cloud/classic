// 작은 그림 기호들. 가는 선 하나로 통일한다.

import { html } from '../lib.js';

export const ChevronLeft = html`
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M14.5 5.5 8 12l6.5 6.5" />
  </svg>
`;

export const ChevronRight = html`
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M9.5 5.5 16 12l-6.5 6.5" />
  </svg>
`;

/** 빠르기 표시: 4분음표 = 80 */
export function Tempo({ bpm }) {
  return html`
    <span class="tempo" role="img" aria-label=${`빠르기 4분음표 ${bpm}`}>
      <svg viewBox="0 0 9 16" width="7" height="13" aria-hidden="true">
        <ellipse cx="3.5" cy="12.7" rx="3.3" ry="2.4" transform="rotate(-22 3.5 12.7)" fill="currentColor" />
        <rect x="6" y="1" width="1" height="11.4" fill="currentColor" />
      </svg>
      <span aria-hidden="true">=</span>
      <span class="num" aria-hidden="true">${bpm}</span>
    </span>
  `;
}
