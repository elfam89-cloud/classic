// 디지털피아노 연결: 상태 버튼과 안내 창.

import { html } from '../lib.js';
import { Sheet } from './parts.js';
import { Keys, KeysFill } from './icons.js';

const LABELS = {
  unsupported: '피아노 연결',
  idle: '피아노 연결',
  asking: '연결하는 중',
  empty: '피아노 찾는 중',
  blocked: '연결 안 됨',
  connected: '연결됨',
};

/** 설정 화면에 적는 연결 상태 */
export function connectLabel(midi) {
  if (midi.status === 'connected') return midi.devices[0] || '연결됨';
  return midi.status === 'asking' || midi.status === 'empty' ? LABELS[midi.status] : '연결 안 됨';
}

export function ConnectButton({ midi, onClick }) {
  const on = midi.status === 'connected';
  return html`
    <button type="button" class=${`connect ${on ? 'on' : ''}`} aria-haspopup="dialog" onClick=${onClick}>
      <${on ? KeysFill : Keys} size=${22} />${LABELS[midi.status]}
    </button>
  `;
}

const NOTES = {
  empty: '연결은 허용됐는데 피아노가 보이지 않아요. 케이블과 피아노 전원을 확인해 주세요.',
  blocked: '이 화면에서는 피아노 연결이 막혀 있어요. 미리보기에서는 막힐 수 있고, 앱으로 설치하면 연결할 수 있어요.',
  unsupported: '이 브라우저에는 피아노 연결 기능이 없어요. 아이폰과 아이패드는 앱으로 설치한 뒤에 연결할 수 있어요.',
};

export function ConnectSheet({ midi, onConnect, onClose }) {
  const connected = midi.status === 'connected';
  const canTry = !connected && midi.status !== 'unsupported';
  return html`
    <${Sheet}
      title=${connected ? '피아노가 연결됐어요' : '디지털피아노 연결'}
      onClose=${onClose}
      footer=${html`<button type="button" class="btn primary" disabled=${midi.status === 'asking'} onClick=${canTry ? onConnect : onClose}>
        ${canTry ? (midi.status === 'asking' ? '연결하는 중' : '연결하기') : '확인'}
      </button>`}
    >
      ${connected && html`<p class="lead"><b>${midi.devices.join(', ')}</b><br />건반을 눌러 보세요. 화면 건반이 함께 움직여요.</p>`}
      ${NOTES[midi.status] && html`<p class="notice" role="status">${NOTES[midi.status]}</p>`}
      ${!connected &&
      html`
        <ol class="how">
          <li>디지털피아노를 켜고 USB 케이블로 이 기기에 꽂아요.</li>
          <li><b>연결하기</b>를 누르고, 허용할지 물으면 <b>허용</b>을 골라요.</li>
          <li>건반을 하나 눌러요. 화면 건반이 같이 움직이면 끝이에요.</li>
        </ol>
        <p class="soft-text">피아노가 없어도 화면 건반으로 칠 수 있어요. 일반 피아노 소리를 마이크로 듣는 기능은 준비하고 있어요.</p>
      `}
    <//>
  `;
}
