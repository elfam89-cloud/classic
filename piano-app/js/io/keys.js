// 컴퓨터 자판으로 건반 치기 (피아노가 없을 때 시험용).
// 아랫줄 Z X C V B N M = 낮은 도~시, 윗줄 Q W E R T Y U I = 가온 도~높은 도. 검은건반은 그 윗줄.

import { input } from './input.js';

const LOW_ROW = ['KeyZ', 'KeyS', 'KeyX', 'KeyD', 'KeyC', 'KeyV', 'KeyG', 'KeyB', 'KeyH', 'KeyN', 'KeyJ', 'KeyM'];
const HIGH_ROW = [
  'KeyQ', 'Digit2', 'KeyW', 'Digit3', 'KeyE', 'KeyR', 'Digit5', 'KeyT', 'Digit6', 'KeyY', 'Digit7', 'KeyU',
  'KeyI', 'Digit9', 'KeyO', 'Digit0', 'KeyP',
];

const CODE_TO_PITCH = new Map();
LOW_ROW.forEach((code, i) => CODE_TO_PITCH.set(code, 48 + i));
HIGH_ROW.forEach((code, i) => CODE_TO_PITCH.set(code, 60 + i));

/** 건반에 적어 줄 자판 글자 */
export const KEY_LABELS = new Map(
  [...CODE_TO_PITCH.entries()].map(([code, pitch]) => [pitch, code.replace('Key', '').replace('Digit', '')]),
);

export function attachKeyboard() {
  const held = new Map();

  const down = (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (document.querySelector('.scrim')) return; // 창이 떠 있을 때는 건반이 울리지 않게
    const pitch = CODE_TO_PITCH.get(e.code);
    if (pitch === undefined || held.has(e.code)) return;
    e.preventDefault();
    held.set(e.code, pitch);
    input.emit({ type: 'on', pitch, source: 'kbd', time: e.timeStamp });
  };

  const up = (e) => {
    const pitch = held.get(e.code);
    if (pitch === undefined) return;
    held.delete(e.code);
    input.emit({ type: 'off', pitch, source: 'kbd', time: e.timeStamp });
  };

  const releaseAll = () => {
    for (const pitch of held.values()) input.emit({ type: 'off', pitch, source: 'kbd' });
    held.clear();
  };

  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', releaseAll);
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
    window.removeEventListener('blur', releaseAll);
  };
}
