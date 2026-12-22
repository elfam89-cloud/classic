// 화면 건반. 손가락이나 마우스로 누를 수 있고, 지금 눌린 건반과 다음에 칠 건반을 보여 준다.
// 진짜 피아노를 연결하면 낮게 접어서 길잡이로만 쓴다.

import { html } from '../lib.js';
import { isBlackKey, midiToSolfege } from '../engine/notation.js';
import { input } from '../io/input.js';
import { KEY_LABELS } from '../io/keys.js';

const MIDDLE_C = 60;

/**
 * @param {{
 *   low: number, high: number, pressed: Set<number>, hints: Map<number, string>, flash: Record<number, string>,
 *   hints = 다음에 칠 건반 → 손가락 번호(모르면 빈 글자)
 *   names: boolean, slim: boolean
 * }} props
 */
export function PianoKeys({ low, high, pressed, hints, flash, names, slim }) {
  const whites = [];
  const blacks = [];
  for (let pitch = low; pitch <= high; pitch++) (isBlackKey(pitch) ? blacks : whites).push(pitch);
  const unit = 100 / whites.length;

  const press = (pitch) => (e) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    input.emit({ type: 'on', pitch, source: 'screen', time: e.timeStamp });
  };
  const release = (pitch) => () => input.emit({ type: 'off', pitch, source: 'screen' });

  const key = (pitch, kind, style) => {
    const classes = ['key', kind];
    if (pressed.has(pitch)) classes.push('down');
    const hint = hints.get(pitch);
    if (hint !== undefined) classes.push('hint');
    if (flash[pitch]) classes.push(`flash-${flash[pitch]}`);
    return html`
      <button
        key=${pitch}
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
        ${hint && html`<span class="key-finger" aria-hidden="true">${hint}</span>`}
        ${kind === 'white' &&
        (names || hint !== undefined || pitch % 12 === 0) &&
        html`<span class=${`key-name ${pitch === MIDDLE_C ? 'middle' : ''}`} aria-hidden="true">${midiToSolfege(pitch)}</span>`}
      </button>
    `;
  };

  return html`
    <div class=${`keyboard ${slim ? 'slim' : ''} ${whites.length > 11 ? 'dense' : ''}`} role="group" aria-label="건반">
      ${whites.map((pitch) => key(pitch, 'white', `width:${unit}%`))}
      ${blacks.map((pitch) => key(pitch, 'black', `left:${(whites.indexOf(pitch - 1) + 1) * unit}%;width:${unit * 0.58}%`))}
    </div>
  `;
}
