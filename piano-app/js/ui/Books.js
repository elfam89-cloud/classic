// 교본 탭: 단원과 곡 목록. 제목을 누르면 다른 교본으로 바꿀 수 있다.

import { html, useState } from '../lib.js';
import { COURSES, coursePieces, findCourse, findPiece } from '../data/pieces.js';
import { store } from '../store.js';
import { Cover, Sheet } from './parts.js';
import { PieceCard, upcoming } from './Home.js';
import { Check, Down, Next } from './icons.js';

function Row({ piece, number, onOpen }) {
  const progress = store.progress(piece);
  let line = piece.origin;
  if (progress.complete) line = progress.best ? `최고 ${progress.best}점` : '완료';
  else if (progress.started) line = `${progress.total}단계 중 ${progress.done}단계 완료`;
  return html`
    <button type="button" class="song-row" onClick=${() => onOpen(piece.id)}>
      <span class="no">${number}</span>
      <${Cover} name=${piece.cover} thumb=${true} />
      <span class="text"><b>${piece.title}</b><small>${line}</small></span>
      ${progress.complete ? html`<span class="done-mark">${progress.best != null && html`<span class="sr-only">완료</span>`}<${Check} size=${14} /></span>` : html`<${Next} size=${16} class="go-mark" />`}
    </button>
  `;
}

export function BooksTab({ courseId, onCourse, onOpen, onStart }) {
  const [picking, setPicking] = useState(false);
  const course = findCourse(courseId) || COURSES[0];
  const pieces = coursePieces(course);
  const done = pieces.filter((p) => store.progress(p).complete).length;
  const currentId = upcoming(1)[0].piece.id;
  let number = 0;

  return html`
    <div class="split">
      <div class=${`cover-top t-${course.cover}`}><${Cover} name=${course.cover} /></div>
      <div class="split-sheet">
        <header class="split-head">
          <h1><button type="button" class="book-pick" aria-haspopup="dialog" onClick=${() => setPicking(true)}>${course.title}<${Down} size=${20} /></button></h1>
          <p>${course.soon ? `${course.about} · ${course.note}` : `${pieces.length}곡 중 ${done}곡 완료`}</p>
        </header>

        ${course.soon
          ? html`
              <section class="soon">
                <h2>악보를 옮기는 중이에요</h2>
                <p>다 되면 이 자리에서 1번부터 바로 칠 수 있어요. 그동안 첫걸음에서 손을 풀어 두세요.</p>
                <button type="button" class="btn primary" onClick=${() => onCourse('first')}>첫걸음 보기</button>
              </section>
            `
          : course.units.map((unit, i) => {
              const list = unit.pieces.map(findPiece);
              const finished = list.filter((p) => store.progress(p).complete).length;
              return html`
                <section class="unit" key=${unit.title}>
                  <header class="sec-head"><h2><span class="soft">${i + 1}단원</span> ${unit.title}</h2><p>${finished} / ${list.length}</p></header>
                  <ol>
                    ${list.map((piece) => {
                      number += 1;
                      return html`<li key=${piece.id} class=${piece.id === currentId ? 'current' : ''}>
                        ${piece.id === currentId
                          ? html`<${PieceCard} piece=${piece} onOpen=${onOpen} onStart=${onStart} />`
                          : html`<${Row} piece=${piece} number=${number} onOpen=${onOpen} />`}
                      </li>`;
                    })}
                  </ol>
                </section>
              `;
            })}
      </div>
    </div>

    ${picking &&
    html`
      <${Sheet} title="교본 고르기" onClose=${() => setPicking(false)}>
        <ul class="pick-list">
          ${COURSES.map((c) => html`
            <li>
              <button type="button" class="song-row" aria-current=${c.id === course.id ? 'true' : null} onClick=${() => { onCourse(c.id); setPicking(false); }}>
                <${Cover} name=${c.cover} thumb=${true} />
                <span class="text"><b>${c.title}</b><small>${c.soon ? `${c.note}, 준비 중` : c.note}</small></span>
                ${c.id === course.id && html`<span class="done-mark"><${Check} size=${14} /></span>`}
              </button>
            </li>
          `)}
        </ul>
      <//>
    `}
  `;
}
