// 첫 화면: 오늘의 연습 카드, 연습 기록, 진도 수첩(곡 목록), 준비 중인 교본.

import { html } from '../lib.js';
import { BOOKS, COMING, PIECES } from '../data/pieces.js';
import { store } from '../store.js';
import { GrapeRow } from './Grapes.js';
import { Check, KeysMotif, Lock, LogoMark, Play, Tempo } from './icons.js';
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
      <div class="home-inner">
        <header class="home-bar">
          <h1 class="wordmark">${LogoMark} 다시, 피아노</h1>
          <${MidiButton} midi=${midi} onConnect=${onConnect} />
        </header>

        <div class="home-grid">
          <div class="home-side">
            <section class="today" aria-labelledby="today-title">
              <p class="today-label">오늘의 연습</p>
              <h2 id="today-title">${todays.title}</h2>
              <p class="today-meta"><span>${todays.origin}</span><span aria-hidden="true">·</span><${Tempo} bpm=${todays.tempo} /></p>
              <div class="today-progress">
                <${GrapeRow} filled=${todaysRecord.grapes} size="lg" />
                <p>포도알 <b>${todaysRecord.grapes}</b> / 10</p>
              </div>
              <button type="button" class="btn sun big" onClick=${() => onOpen(todays.id)}>${Play} 연습 시작</button>
            </section>

            <section class="stats card" aria-label="연습 기록">
              <dl class="stat-cells">
                <div>
                  <dt>오늘 친 시간</dt>
                  <dd><span class="num">${practice.value}</span>${practice.unit}</dd>
                </div>
                <div>
                  <dt>이어서 연습한 날</dt>
                  <dd><span class="num">${streak}</span>일</dd>
                </div>
              </dl>
              <ol class="week" aria-label="최근 7일">
                ${store.week().map(
                  (day) => html`
                    <li class=${`${day.practiced ? 'done' : ''} ${day.today ? 'is-today' : ''}`}>
                      <span class="week-day" aria-hidden="true">${day.weekday}</span>
                      <span class="week-mark" aria-hidden="true">${day.practiced && Check}</span>
                      <span class="sr-only">${day.weekday}요일 ${day.practiced ? '연습함' : '연습 안 함'}</span>
                    </li>
                  `,
                )}
              </ol>
            </section>
          </div>

          <main class="contents">
            <header class="contents-head">
              <h2>진도 수첩</h2>
              <p>박자 맞추기에서 80점을 넘길 때마다 포도알 하나. 열 알을 채우면 그 곡은 끝이에요.</p>
            </header>

            ${BOOKS.map((book) => {
              const pieces = PIECES.filter((p) => p.book === book.id);
              const finished = pieces.filter((p) => records.get(p.id).grapes >= 10).length;
              return html`
                <section class="book" style=${`--book:${book.color}`}>
                  <header class="book-head">
                    <div>
                      <h3>${book.title}</h3>
                      <p>${book.note}</p>
                    </div>
                    <span class="book-count"><b>${finished}</b> / ${pieces.length} 곡</span>
                  </header>
                  <ul class="nb-rows">
                    ${pieces.map((p) => {
                      const record = records.get(p.id);
                      number += 1;
                      return html`
                        <li>
                          <button type="button" class="nb-row" onClick=${() => onOpen(p.id)}>
                            <span class="nb-no" aria-hidden="true">${number}</span>
                            <span class="nb-title">
                              ${p.title}
                              <small>${p.origin}${record.best != null ? ` · 최고 ${record.best}점` : ''}</small>
                            </span>
                            <span class="nb-grapes">
                              <span class="nb-count" aria-hidden="true"><b>${record.grapes}</b> / 10</span>
                              <${GrapeRow} filled=${record.grapes} />
                            </span>
                          </button>
                        </li>
                      `;
                    })}
                  </ul>
                </section>
              `;
            })}

            <section class="book">
              <header class="book-head">
                <div>
                  <h3>준비 중인 교본</h3>
                  <p>학원에서 배우던 순서 그대로 준비하고 있어요</p>
                </div>
              </header>
              <ul class="shelf">
                ${COMING.map(
                  (book) => html`
                    <li class="cover-card" style=${`--book:${book.color}`}>
                      <span class="cover-note">${book.note}</span>
                      <strong>${book.title}</strong>
                      <span class="cover-badge">${Lock} 준비 중</span>
                      ${KeysMotif}
                    </li>
                  `,
                )}
              </ul>
            </section>

            <p class="home-foot">시제품이라 곡은 여섯 개예요. 연습 기록은 지금 쓰는 이 기기에만 저장돼요.</p>
          </main>
        </div>
      </div>
    </div>
  `;
}
