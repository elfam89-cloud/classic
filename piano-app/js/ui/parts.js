// 여러 화면이 함께 쓰는 부품: 표지 이미지, 버튼, 스위치, 선택 칸, 아래에서 올라오는 창.

import { html, useEffect, useRef } from '../lib.js';
import { Close } from './icons.js';

/** 표지 이미지. thumb = 목록·달력용 작은 파일(건반 부분만 잘라 둔 것) */
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
export function Cover({ name, thumb = false }) {
  const size = thumb ? 320 : 1100;
  // 이미지를 못 받아 와도 깨진 그림 표시 대신 표지의 바탕색만 남는다.
  const onError = (e) => {
    e.target.src = BLANK;
  };
  return html`<img class=${`cover-img t-${name}`} onError=${onError} src=${`assets/covers/${name}${thumb ? '-s' : ''}.webp`} alt="" width=${size} height=${size} decoding="async" draggable="false" />`;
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
  // 방향키로도 고를 수 있다
  const onKeyDown = (e) => {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    const at = options.findIndex(([key]) => key === value);
    const next = (at + by + options.length) % options.length;
    e.currentTarget.children[next].focus();
    onChange(options[next][0]);
  };
  return html`
    <div class="choice" role="radiogroup" aria-label=${label} onKeyDown=${onKeyDown}>
      ${options.map(
        ([key, text]) => html`
          <button type="button" role="radio" aria-checked=${value === key} tabindex=${value === key ? 0 : -1} onClick=${() => value !== key && onChange(key)}>${text}</button>
        `,
      )}
    </div>
  `;
}

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), a[href]';

/** 떠 있는 창의 공통 동작: 열리면 초점을 받고, Tab은 창 안에서만 돌고, Esc로 닫히고, 닫히면 원래 자리로 돌아간다. */
export function useDialog(ref, onClose) {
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
      const inside = ref.current.contains(document.activeElement);
      if (!inside || document.activeElement === edge || document.activeElement === ref.current) {
        e.preventDefault();
        (e.shiftKey ? items[items.length - 1] : items[0]).focus();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      const target = before && before !== document.body && before.isConnected ? before : document.querySelector('.transport .go');
      target?.focus({ preventScroll: true });
    };
  }, []);
}

/** 아래에서 올라오는 창(태블릿에서는 가운데). 바깥을 누르거나 Esc나 기기의 '뒤로'를 누르면 닫힌다. */
export function Sheet({ title, onClose, children, footer }) {
  const ref = useRef(null);
  useDialog(ref, onClose);
  // 창이 열려 있는 동안 브라우저 기록을 한 칸 쌓아 둔다. '뒤로'는 그 칸만 걷어 내므로 아래 화면은 그대로 남는다.
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    try {
      window.history.pushState({ ...window.history.state, sheet: true }, '');
    } catch {
      // 기록을 쓸 수 없는 환경
    }
    const onPop = () => close.current();
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      if (window.history.state?.sheet) window.history.back();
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
