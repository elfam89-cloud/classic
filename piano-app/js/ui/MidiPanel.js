// 피아노 연결 상태 버튼과 연결 안내 창.

import { html, useState } from '../lib.js';

const PILL_TEXT = {
  unsupported: '피아노 연결 안 됨',
  idle: '피아노 연결',
  asking: '연결하는 중',
  empty: '피아노를 찾는 중',
  blocked: '연결이 막혀 있어요',
};

/**
 * @param {{midi: {status: string, devices: string[]}, onConnect: () => void}} props
 */
export function MidiButton({ midi, onConnect }) {
  const [open, setOpen] = useState(false);
  const connected = midi.status === 'connected';
  const label = connected ? '피아노 연결됨' : PILL_TEXT[midi.status];

  return html`
    <button type="button" class=${`midi-pill ${midi.status}`} onClick=${() => setOpen(true)}>
      <span class="midi-dot" aria-hidden="true"></span>${label}
    </button>
    ${open &&
    html`
      <div class="sheet-backdrop" onClick=${(e) => e.target === e.currentTarget && setOpen(false)}>
        <section class="sheet" role="dialog" aria-modal="true" aria-labelledby="midi-title">
          <h2 id="midi-title" class="sheet-title">디지털피아노 연결</h2>

          ${connected &&
          html`<p class="notice ok"><strong>${midi.devices.join(', ')}</strong>가 연결됐어요. 건반을 눌러 보세요.</p>`}
          ${midi.status === 'empty' &&
          html`<p class="notice">연결 허용은 됐는데 피아노가 보이지 않아요. 케이블과 피아노 전원을 확인해 주세요.</p>`}
          ${midi.status === 'blocked' &&
          html`<p class="notice warn">
            지금 화면에서는 브라우저가 피아노 연결을 막고 있어요. 미리보기 화면에서는 막혀 있을 수 있어요. 정식 주소로 열면 연결돼요.
          </p>`}
          ${midi.status === 'unsupported' &&
          html`<p class="notice warn">
            이 브라우저는 피아노 연결 기능이 없어요. 컴퓨터나 안드로이드 기기의 크롬에서 열어 주세요. 아이폰과 아이패드는 앱으로
            만든 뒤에 연결할 수 있어요.
          </p>`}

          <ol class="steps">
            <li>디지털피아노를 켜고 USB 케이블로 컴퓨터(또는 안드로이드 기기)에 꽂아요.</li>
            <li>아래 <b>연결하기</b>를 누르고, 브라우저가 물으면 <b>허용</b>을 눌러요.</li>
            <li>건반을 누르면 화면 건반이 같이 눌려요.</li>
          </ol>
          <p class="quiet">
            피아노가 없어도 화면 건반이나 컴퓨터 자판으로 쳐 볼 수 있어요. 일반 피아노를 마이크로 듣는 기능은 다음 단계에서 만들어요.
          </p>

          <footer class="sheet-actions">
            <button type="button" class="btn" onClick=${() => setOpen(false)}>닫기</button>
            ${midi.status !== 'unsupported' &&
            !connected &&
            html`<button type="button" class="btn primary" onClick=${onConnect} disabled=${midi.status === 'asking'}>연결하기</button>`}
          </footer>
        </section>
      </div>
    `}
  `;
}
