// 화면 건반. 손가락(터치)이나 마우스로 누를 수 있고, 지금 눌린 건반과 다음에 칠 건반을 보여 준다.
// 진짜 피아노를 연결해서 칠 때는 접어서 길잡이 띠로만 쓴다.

import { html } from '../lib.js';
import { isBlackKey, midiToSolfege } from '../engine/notation.js';
import { input } from '../io/input.js';
import { KEY_LABELS } from '../io/keys.js';

const MIDDLE_C = 60;

/**
 * @param {{
 *   low: number, high: number, pressed: Set<number>, hints: number[], flash: Record<number, string>,
 *   mini: boolean, onToggleMini: () => void
 * }} props
 */
export function PianoKeys({ low, high, pressed, hints, flash, mini, onToggleMini }) {
  const whites = [];
  const blacks = [];
  for (let pitch = low; pitch <= high; pitch++) (isBlackKey(pitch) ? blacks : whites).push(pitch);
  const whiteWidth = 100 / whites.length;

  const press = (pitch) => (e) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    input.emit({ type: 'on', pitch, source: 'screen', time: e.timeStamp });
  };
  const release = (pitch) => () => input.emit({ type: 'off', pitch, source: 'screen' });

  const key = (pitch, kind, style) => {
    const classes = ['key', kind];
    if (pressed.has(pitch)) classes.push('down');
    if (hints.includes(pitch)) classes.push('hint');
    if (flash[pitch]) classes.push(`flash-${flash[pitch]}`);
    if (pitch === MIDDLE_C) classes.push('middle-c');
    return html`
      <button
        type="button"
        tabindex="-1"
        class=${classes.join(' ')}
        style=${style}
        aria-label=${midiToSolfege(pitch)}
        data-pitch=${pitch}
        onPointerDown=${press(pitch)}
        onPointerUp=${release(pitch)}
        onPointerCancel=${release(pitch)}
        onContextMenu=${(e) => e.preventDefault()}
      >
        ${KEY_LABELS.has(pitch) && html`<span class="key-letter" aria-hidden="true">${KEY_LABELS.get(pitch)}</span>`}
        ${kind === 'white' && pitch % 12 === 0 && html`<span class="key-name" aria-hidden="true">도</span>`}
      </button>
    `;
  };

  return html`
    <div class=${`keyboard ${mini ? 'mini' : ''}`}>
      <button type="button" class="kb-grab" aria-label=${mini ? '건반 펼치기' : '건반 접기'} aria-expanded=${!mini} onClick=${onToggleMini}></button>
      <div class="felt" aria-hidden="true"></div>
      <div class="keys" role="group" aria-label="건반">
        ${whites.map((pitch) => key(pitch, 'white', `width:${whiteWidth}%`))}
        ${blacks.map((pitch) => {
          const left = (whites.indexOf(pitch - 1) + 1) * whiteWidth;
          return key(pitch, 'black', `left:${left}%;width:${whiteWidth * 0.6}%`);
        })}
      </div>
    </div>
  `;
}
