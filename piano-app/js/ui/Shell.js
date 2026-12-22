// 탭 화면의 틀. 폰에서는 아래쪽 탭, 태블릿에서는 왼쪽 세로 메뉴.

import { html } from '../lib.js';
import { Home, HomeFill, Book, BookFill, Chart, ChartFill, Gear, GearFill } from './icons.js';

const TABS = [
  ['home', '홈', Home, HomeFill],
  ['books', '교본', Book, BookFill],
  ['records', '기록', Chart, ChartFill],
  ['settings', '설정', Gear, GearFill],
];

export function Shell({ tab, onTab, children }) {
  return html`
    <div class="shell">
      <main class=${`tab-page tab-${tab}`} id="main">${children}</main>
      <nav class="tabs" aria-label="주 메뉴">
        <p class="tabs-brand" aria-hidden="true">다시,<br />피아노</p>
        ${TABS.map(([id, label, Icon, IconOn]) => html`
          <button type="button" aria-current=${tab === id ? 'page' : null} onClick=${() => onTab(id)}>
            <${tab === id ? IconOn : Icon} />
            <span>${label}</span>
          </button>
        `)}
      </nav>
    </div>
  `;
}
