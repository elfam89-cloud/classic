// 설정 탭.

import { html, useState } from '../lib.js';
import { store } from '../store.js';
import { Choice, Sheet, Switch } from './parts.js';
import { connectLabel } from './Connect.js';
import { Next } from './icons.js';

export const GOALS = [[5, '5분'], [10, '10분'], [15, '15분'], [30, '30분'], [60, '1시간']];
export const LEVELS = [
  ['beyer', '바이엘'],
  ['czerny100', '체르니 100'],
  ['czerny30', '체르니 30 이상'],
  ['forgot', '기억이 안 나요'],
];
export const PIANOS = [
  ['digital', '디지털피아노', '케이블로 연결하면 피아노로 친 음을 채점해요'],
  ['acoustic', '일반 피아노', '지금은 화면 건반으로 쳐요. 마이크 기능은 준비 중이에요'],
  ['none', '아직 없어요', '화면 건반으로 먼저 쳐 볼 수 있어요'],
];

const LICENSES = [
  ['Dasi Sans (Pretendard를 줄인 글꼴)', 'SIL OFL 1.1'],
  ['VexFlow', '악보 그리기, MIT'],
  ['Preact, htm', '화면 구성, MIT · Apache 2.0'],
  ['Phosphor Icons', '아이콘, MIT'],
];

function Row({ label, value, onClick, danger }) {
  return html`
    <button type="button" class=${`row ${danger ? 'danger' : ''}`} onClick=${onClick}>
      <span class="row-text"><b>${label}</b></span>
      ${value && html`<span class="row-value">${value}</span>`}
      <${Next} size=${16} class="row-next" />
    </button>
  `;
}

export function SettingsTab({ midi, onConnect }) {
  const s = store.settings;
  const [sheet, setSheet] = useState(null);
  const close = () => setSheet(null);
  const pick = (key, value) => {
    store.set({ [key]: value });
    close();
  };
  const nameOf = (list, id) => list.find(([key]) => key === id)?.[1] || '고르지 않음';

  return html`
    <header class="page-head"><h1>설정</h1></header>
    <div class="settings">
      <section>
        <h2>연습</h2>
        <div class="field"><h3>하루 목표</h3><${Choice} label="하루 목표" value=${s.goalMinutes} options=${GOALS} onChange=${(v) => store.set({ goalMinutes: v })} /></div>
        <div class="rows">
          <${Switch} label="메트로놈" note="박자 맞추기에서 들려요" checked=${s.metronome} onChange=${(v) => store.set({ metronome: v })} />
          <${Switch} label="다음 건반 표시" note="칠 건반에 색이 들어와요" checked=${s.hints} onChange=${(v) => store.set({ hints: v })} />
          <${Switch} label="건반에 계이름 표시" checked=${s.keyNames} onChange=${(v) => store.set({ keyNames: v })} />
          <${Switch} label="악보 크게 보기" checked=${s.largeScore} onChange=${(v) => store.set({ largeScore: v })} />
          <${Row} label="예전에 배운 교본" value=${nameOf(LEVELS, s.level)} onClick=${() => setSheet('level')} />
        </div>
      </section>

      <section>
        <h2>피아노</h2>
        <div class="rows">
          <${Row} label="디지털피아노 연결" value=${connectLabel(midi)} onClick=${onConnect} />
          <${Row} label="집에 있는 피아노" value=${nameOf(PIANOS, s.piano)} onClick=${() => setSheet('piano')} />
        </div>
      </section>

      <section>
        <h2>앱</h2>
        <div class="rows">
          <${Row} label="오픈소스 라이선스" onClick=${() => setSheet('license')} />
          <${Row} label="연습 기록 지우기" danger=${true} onClick=${() => setSheet('clear')} />
        </div>
        <p class="soft-text">연습 기록은 지금 이 기기에만 저장돼요.</p>
      </section>
    </div>

    ${(sheet === 'piano' || sheet === 'level') &&
    html`
      <${Sheet} title=${sheet === 'piano' ? '집에 있는 피아노' : '예전에 배운 교본'} onClose=${close}>
        <div class="options">
          ${(sheet === 'piano' ? PIANOS : LEVELS).map(([id, name, note]) => html`
            <button type="button" aria-pressed=${s[sheet] === id} onClick=${() => pick(sheet, id)}><b>${name}</b>${note && html`<small>${note}</small>`}</button>
          `)}
        </div>
      <//>
    `}
    ${sheet === 'license' &&
    html`<${Sheet} title="오픈소스 라이선스" onClose=${close}><dl class="licenses">${LICENSES.map(([name, note]) => html`<div><dt>${name}</dt><dd>${note}</dd></div>`)}</dl><//>`}
    ${sheet === 'clear' &&
    html`
      <${Sheet}
        title="연습 기록을 지울까요?"
        onClose=${close}
        footer=${html`
          <button type="button" class="btn plain" onClick=${close}>그대로 두기</button>
          <button type="button" class="btn danger" onClick=${() => { store.clearRecords(); close(); }}>모두 지우기</button>
        `}
      >
        <p class="lead">연습 시간, 점수, 완료한 단계가 모두 사라지고 되돌릴 수 없어요. 설정은 그대로 남아요.</p>
      <//>
    `}
  `;
}
