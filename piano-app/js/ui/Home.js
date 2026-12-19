// 첫 화면: 검은 표지(오늘의 연습 + 연습 기록) 뒤에 진도 수첩.

import { html } from '../lib.js';
import { BOOKS, COMING, PIECES } from '../data/pieces.js';
import { store } from '../store.js';
import { Grapes, GrapeDots } from './Grapes.js';
import { Tempo } from './icons.js';
import { MidiButton } from './MidiPanel.js';

function practiceTime(seconds) {
  if (seconds < 60) return { value: seconds, unit: '초' };
  return { value: Math.floor(seconds / 60), unit: '분' };
}

export function Home({ midi, onConnect, onOpen }) {
  const records = new Map(PIECES.map((p) => [p.id, store.piece(p.id)]));
  // 오늘의 연습 = 아직 포도송이를 다 못 채운 첫 곡
  const todays = PIECES.find((p) => records.get(p.id).grapes < 10) || PIECES[PIECES.length - 1];
  const todaysRecord = records.get(todays.id);
  const practice = practiceTime(store.todaySeconds());
  const streak = store.streak();
  let number = 0;

  return html`
    <div class="home">
      <header class="cover">
        <div class="cover-bar">
          <h1 class="wordmark">다시, 피아노 <i lang="it">da capo</i></h1>
          <${MidiButton} midi=${midi} onConnect=${onConnect} />
        </div>

        <section class="today" aria-labelledby="today-title">
          <p class="eyebrow">오늘의 연습</p>
          <h2 id="today-title">${todays.title}</h2>
          <p class="today-meta"><span>${todays.origin}</span><span aria-hidden="true">·</span><${Tempo} bpm=${todays.tempo} /></p>
          <div class="today-go">
            <button type="button" class="btn on-dark big" onClick=${() => onOpen(todays.id)}>연습 시작</button>
            <div class="today-progress">
              <p><span class="num">${todaysRecord.grapes} / 10</span>포도알</p>
              <${Grapes} filled=${todaysRecord.grapes} size=${52} />
            </div>
          </div>
        </section>

        <dl class="ledger stats">
          <div>
            <dt>오늘 친 시간</dt>
            <dd><span class="num">${practice.value}</span>${practice.unit}</dd>
          </div>
          <div>
            <dt>이어서 연습한 날</dt>
            <dd><span class="num">${streak}</span>일</dd>
          </div>
          <div class="ledger-week">
            <dt class="sr-only">최근 7일 연습</dt>
            <dd>
              <ol class="week">
                ${store.week().map(
                  (day) => html`
                    <li class=${`${day.practiced ? 'done' : ''} ${day.today ? 'is-today' : ''}`}>
                      <span class="week-day" aria-hidden="true">${day.weekday}</span>
                      <span class="week-mark" aria-hidden="true"></span>
                      <span class="sr-only">${day.weekday}요일 ${day.practiced ? '연습함' : '연습 안 함'}</span>
                    </li>
                  `,
                )}
              </ol>
            </dd>
          </div>
        </dl>
      </header>

      <main class="contents">
        <header class="contents-head">
          <h2>진도 수첩</h2>
          <p>박자 맞추기에서 80점을 넘길 때마다 포도알 하나. 열 알을 채우면 그 곡은 끝이에요.</p>
        </header>

        ${BOOKS.map(
          (book) => html`
            <section class="book">
              <header class="book-head">
                <h3>${book.title}<small>${book.note}</small></h3>
                <span aria-hidden="true">포도알</span>
                <span aria-hidden="true">최고</span>
              </header>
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
                        <span class=${`nb-best ${record.best == null ? 'none' : ''}`}>
                          ${record.best ?? '–'}<span class="sr-only">${record.best == null ? '기록 없음' : '점'}</span>
                        </span>
                      </button>
                    </li>
                  `;
                })}
              </ul>
            </section>
          `,
        )}

        <section class="book">
          <header class="book-head">
            <h3>준비 중인 교본</h3>
          </header>
          <ul class="coming">
            ${COMING.map((title) => html`<li>${title}<span>준비 중</span></li>`)}
          </ul>
        </section>

        <p class="home-foot">시제품이라 곡은 여섯 개예요. 연습 기록은 지금 쓰는 이 기기에만 저장돼요.</p>
      </main>
    </div>
  `;
}
