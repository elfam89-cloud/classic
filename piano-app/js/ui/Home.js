// 첫 화면: 오늘의 곡 + 연습 기록 + 진도 수첩.

import { html } from '../lib.js';
import { BOOKS, COMING, PIECES } from '../data/pieces.js';
import { store } from '../store.js';
import { Grapes, GrapeDots } from './Grapes.js';
import { MidiButton } from './MidiPanel.js';

function minutesText(seconds) {
  if (seconds < 60) return { value: seconds, unit: '초' };
  return { value: Math.floor(seconds / 60), unit: '분' };
}

export function Home({ midi, onConnect, onOpen }) {
  const records = new Map(PIECES.map((p) => [p.id, store.piece(p.id)]));
  // 오늘의 곡 = 아직 포도송이를 다 못 채운 첫 곡
  const todays = PIECES.find((p) => records.get(p.id).grapes < 10) || PIECES[PIECES.length - 1];
  const todaysRecord = records.get(todays.id);
  const practice = minutesText(store.todaySeconds());
  const streak = store.streak();
  let number = 0;

  return html`
    <div class="home">
      <header class="topbar">
        <div class="brand">
          <h1>다시, 피아노</h1>
          <span class="tag">프로토타입</span>
        </div>
        <${MidiButton} midi=${midi} onConnect=${onConnect} />
      </header>

      <main class="home-main">
        <section class="today" aria-labelledby="today-title">
          <div class="today-text">
            <p class="kicker">오늘의 곡</p>
            <h2 id="today-title">${todays.title}</h2>
            <p class="origin">${todays.origin} · 포도알 ${todaysRecord.grapes} / 10</p>
            <button type="button" class="btn primary big" onClick=${() => onOpen(todays.id)}>연습 시작</button>
          </div>
          <${Grapes} filled=${todaysRecord.grapes} size=${128} />

          <dl class="stats">
            <div>
              <dt>오늘 친 시간</dt>
              <dd><span class="num">${practice.value}</span>${practice.unit}</dd>
            </div>
            <div>
              <dt>이어서 연습한 날</dt>
              <dd><span class="num">${streak}</span>일</dd>
            </div>
          </dl>
          <ol class="week" aria-label="최근 7일 연습">
            ${store.week().map(
              (day) => html`
                <li class=${`${day.practiced ? 'done' : ''} ${day.today ? 'is-today' : ''}`}>
                  <span class="week-mark" aria-hidden="true"></span>
                  <span class="week-day">${day.weekday}</span>
                  <span class="sr-only">${day.practiced ? '연습함' : '연습 안 함'}</span>
                </li>
              `,
            )}
          </ol>
        </section>

        <section class="notebook" aria-labelledby="notebook-title">
          <h2 id="notebook-title">진도 수첩</h2>
          <div class="nb-head" aria-hidden="true">
            <span>번호</span><span>곡</span><span>포도알</span><span>최고</span><span>확인</span>
          </div>
          ${BOOKS.map(
            (book) => html`
              <h3 class="nb-book">${book.title}<small>${book.note}</small></h3>
              <ul class="nb-rows">
                ${PIECES.filter((p) => p.book === book.id).map((p) => {
                  const record = records.get(p.id);
                  number += 1;
                  return html`
                    <li>
                      <button type="button" class="nb-row" onClick=${() => onOpen(p.id)}>
                        <span class="nb-no">${number}</span>
                        <span class="nb-title">${p.title}<small>${p.origin}</small></span>
                        <${GrapeDots} filled=${record.grapes} />
                        <span class="nb-best">${record.best ?? '–'}</span>
                        <span class=${`nb-check ${record.grapes >= 10 ? 'done' : ''}`}>
                          ${record.grapes >= 10 ? '참 잘했어요' : ''}
                        </span>
                      </button>
                    </li>
                  `;
                })}
              </ul>
            `,
          )}

          <h3 class="nb-book">준비 중인 교본<small>악보를 디지털로 옮기는 작업이 끝나면 열려요</small></h3>
          <ul class="coming">
            ${COMING.map((title) => html`<li>${title}</li>`)}
          </ul>
        </section>
      </main>

      <footer class="home-foot">
        연습 기록은 지금 쓰는 이 브라우저에만 저장돼요. 프로토타입이라 곡은 여섯 개뿐이에요.
      </footer>
    </div>
  `;
}
