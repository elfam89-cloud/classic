// 작은 그림 기호들. 선 굵기 2, 끝이 둥근 선 하나로 통일한다.

import { html } from '../lib.js';

const line = (size, body) => html`
  <svg viewBox="0 0 24 24" width=${size} height=${size} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    ${body}
  </svg>
`;

export const ChevronLeft = line(24, html`<path d="M15 5l-7 7 7 7" />`);
export const ChevronRight = line(18, html`<path d="M9 5l7 7-7 7" />`);
export const Check = line(14, html`<path d="M5 12.5l4.5 4.5L19 7.5" />`);

export const Play = html`
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
    <path d="M7 4.6v14.8a1 1 0 0 0 1.5.86l12.6-7.4a1 1 0 0 0 0-1.72L8.5 3.74A1 1 0 0 0 7 4.6z" fill="currentColor" />
  </svg>
`;

export const Stop = html`
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
    <rect x="5" y="5" width="14" height="14" rx="3" fill="currentColor" />
  </svg>
`;

export const Lock = html`
  <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
    <path d="M8 10V7.5a4 4 0 0 1 8 0V10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
    <rect x="5" y="10" width="14" height="11" rx="3" fill="currentColor" />
  </svg>
`;

/**
 * 상표: 도돌이표. 악보에서 "다시 치라"는 뜻의 기호(점 둘, 가는 줄, 굵은 줄)를 검은 네모 안에 넣었다.
 */
export const LogoMark = html`
  <svg class="logo-mark" viewBox="0 0 28 28" width="28" height="28" aria-hidden="true">
    <rect width="28" height="28" rx="8.5" fill="currentColor" />
    <circle cx="8.6" cy="11" r="1.75" fill="#fff" />
    <circle cx="8.6" cy="17" r="1.75" fill="#fff" />
    <rect x="13" y="7.5" width="1.7" height="13" rx="0.85" fill="#fff" />
    <rect x="16.9" y="7.5" width="3.7" height="13" rx="1.2" fill="#fff" />
  </svg>
`;

/** 교본 표지 아래쪽에 넣는 작은 건반 무늬 */
export const KeysMotif = html`
  <svg class="keys-motif" viewBox="0 0 112 30" preserveAspectRatio="none" aria-hidden="true">
    ${[0, 1, 2, 3, 4, 5, 6].map((i) => html`<rect x=${i * 16 + 0.75} y="0" width="14.5" height="30" rx="2.5" fill="#fff" />`)}
    ${[1, 2, 4, 5, 6].map((i) => html`<rect x=${i * 16 - 4.5} y="0" width="9" height="18" rx="2" fill="#16171A" />`)}
  </svg>
`;

/** 빠르기 표시: 4분음표 = 80 */
export function Tempo({ bpm }) {
  return html`
    <span class="tempo" role="img" aria-label=${`빠르기 4분음표 ${bpm}`}>
      <svg viewBox="0 0 9 16" width="7" height="13" aria-hidden="true">
        <ellipse cx="3.5" cy="12.7" rx="3.3" ry="2.4" transform="rotate(-22 3.5 12.7)" fill="currentColor" />
        <rect x="6" y="1" width="1.2" height="11.4" fill="currentColor" />
      </svg>
      <span aria-hidden="true">=</span>
      <span class="num" aria-hidden="true">${bpm}</span>
    </span>
  `;
}
