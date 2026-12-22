// 여러 화면이 함께 쓰는 부품: 표지 이미지, 버튼, 스위치, 선택 칸, 아래에서 올라오는 창.

import { html, useEffect, useRef } from '../lib.js';
import { Close } from './icons.js';

/** 표지 이미지. thumb = 목록·달력용 작은 파일(건반 부분만 잘라 둔 것) */
export function Cover({ name, thumb = false }) {
  const size = thumb ? 320 : 1100;
  return html`<img class="cover-img" src=${`assets/covers/${name}${thumb ? '-s' : ''}.webp`} alt="" width=${size} height=${size} decoding="async" draggable="false" />`;
}

export function IconButton({ label, onClick, children, class: extra = '', ...rest }) {
  return html`<button type="button" class=${`icon-btn ${extra}`} aria-label=${label} onClick=${onClick} ...${rest}>${children}</button>`;
}

export function Switch({ label, note, checked, onChange }) {
  return html`
    <label class="row">
      <span class="row-text"><b>${label}</b>${note && html`<small>${note}</small>`}</span>
      <input type="checkbox" role="switch" class="switch" checked=${checked} onChange=${(e) => onChange(e.target.checked)} />
    </label>
  `;
}

/** 나란히 놓인 선택 칸. options = [[값, 글자], …] */
export function Choice({ label, value, options, onChange }) {
  return html`
    <div class="choice" role="radiogroup" aria-label=${label}>
      ${options.map(
        ([key, text]) => html`
          <button type="button" role="radio" aria-checked=${value === key} onClick=${() => value !== key && onChange(key)}>${text}</button>
        `,
      )}
    </div>
  `;
}

/** 단계 진행 막대 */
export function Steps({ done, total, class: extra = '' }) {
  return html`
    <div class=${`steps-bar ${extra}`} role="img" aria-label=${`${total}단계 중 ${done}단계 완료`}>
      ${Array.from({ length: total }, (_, i) => html`<i class=${i < done ? 'on' : ''}></i>`)}
    </div>
  `;
}

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), a[href]';

/** 아래에서 올라오는 창(태블릿에서는 가운데). 바깥을 누르거나 Esc를 누르면 닫힌다. */
export function Sheet({ title, onClose, children, footer }) {
  const ref = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const before = document.activeElement;
    ref.current.focus({ preventScroll: true });
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close.current();
      }
      if (e.key !== 'Tab') return;
      const items = [...ref.current.querySelectorAll(FOCUSABLE)];
      if (!items.length) return;
      const edge = e.shiftKey ? items[0] : items[items.length - 1];
      if (document.activeElement === edge || document.activeElement === ref.current) {
        e.preventDefault();
        (e.shiftKey ? items[items.length - 1] : items[0]).focus();
      }
    };
    // 초점이 창 밖에 있어도 Esc로 닫히도록 문서 전체에서 듣는다
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      before?.focus?.({ preventScroll: true });
    };
  }, []);

  return html`
    <div class="scrim" onClick=${(e) => e.target === e.currentTarget && onClose()}>
      <section class="sheet" role="dialog" aria-modal="true" aria-label=${title} tabindex="-1" ref=${ref}>
        <header class="sheet-head">
          <h2>${title}</h2>
          <${IconButton} label="닫기" onClick=${onClose}><${Close} /><//>
        </header>
        <div class="sheet-body">${children}</div>
        ${footer && html`<footer class="sheet-foot">${footer}</footer>`}
      </section>
    </div>
  `;
}

export function minutes(seconds) {
  return seconds > 0 && seconds < 60 ? 1 : Math.round(seconds / 60);
}
