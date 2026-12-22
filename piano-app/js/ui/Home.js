// 홈: 이어서 칠 곡, 오늘 연습, 다음에 칠 곡, 교본.

import { html } from '../lib.js';
import { COURSES, coursePieces, describeStep } from '../data/pieces.js';
import { store } from '../store.js';
import { Cover, minutes } from './parts.js';
import { ConnectButton } from './Connect.js';
import { Play } from './icons.js';

/** 이어서 칠 곡부터 차례대로. 가장 최근에 치다 만 곡이 맨 앞에 온다. */
export function upcoming(count) {
  const all = COURSES.flatMap(coursePieces).map((piece) => ({ piece, progress: store.progress(piece) }));
  const open = all.filter((e) => !e.progress.complete);
  const pool = open.length ? open : all; // 다 끝냈으면 최근에 친 곡부터
  const latest = pool.filter((e) => e.progress.started).sort((a, b) => b.progress.last - a.progress.last)[0] || pool[0];
  const from = pool.indexOf(latest);
  return [...pool.slice(from), ...pool.slice(0, from)].slice(0, count);
}

/** 지금 칠 단계: 아직 안 끝난 첫 단계. 다 끝낸 곡은 마지막 단계 */
export function stepNow(piece, progress = store.progress(piece)) {
  const step = progress.next || piece.steps[piece.steps.length - 1];
  return { step, number: piece.steps.indexOf(step) + 1, title: describeStep(piece, step).title };
}

/** 표지 위에 제목과 시작 버튼이 놓인 큰 카드 */
export function PieceCard({ piece, onOpen, onStart }) {
  const progress = store.progress(piece);
  const now = stepNow(piece, progress);
  return html`
    <article class=${`card on-cover t-${piece.cover}`}>
      <${Cover} name=${piece.cover} />
      <button type="button" class="card-open" onClick=${() => onOpen(piece.id)}>
        <h2>${piece.title}</h2>
        <span>${progress.complete ? '모든 단계 완료' : `${progress.total}단계 중 ${now.number}단계, ${now.title}`}</span>
      </button>
      <button type="button" class="btn on-art" onClick=${() => onStart(piece.id, now.step.id)}>
        <${Play} size=${18} />${progress.complete ? '다시 치기' : progress.started ? '이어서 연습' : '연습 시작'}
      </button>
    </article>
  `;
}

function Today({ onRecords }) {
  const goal = store.settings.goalMinutes;
  const done = minutes(store.todaySeconds());
  const streak = store.streak();
  const week = store.week();
  let side = '';
  if (done >= goal) side = '오늘 목표를 채웠어요';
  else if (streak > 1) side = `${streak}일 연속 연습 중`;
  return html`
    <section class="today" aria-labelledby="today-title">
      <header class="sec-head">
        <h2 id="today-title">오늘 ${done}분<span class="soft"> / ${goal}분</span></h2>
        ${side && html`<p>${side}</p>`}
      </header>
      <button type="button" class="week" aria-label=${`연습 기록 보기, 이번 주 ${week.filter((d) => d.practiced).length}일 연습`} onClick=${onRecords}>
        ${week.map((day) => {
          const fill = day.practiced ? Math.max(0.12, Math.min(1, day.seconds / 60 / goal)) : 0;
          return html`<span class=${day.today ? 'now' : ''}><i><b style=${`width:${Math.round(fill * 100)}%`}></b></i>${day.weekday}</span>`;
        })}
      </button>
    </section>
  `;
}

export function HomeTab({ midi, onConnect, onOpen, onStart, onBook, onRecords }) {
  const [first, ...rest] = upcoming(5);
  return html`
    <header class="top">
      <h1 class="brand">다시, 피아노</h1>
      <${ConnectButton} midi=${midi} onClick=${onConnect} />
    </header>
    <div class="home-grid">
      <div class="home-main"><${PieceCard} piece=${first.piece} onOpen=${onOpen} onStart=${onStart} /></div>
      <${Today} onRecords=${onRecords} />
      ${rest.length > 0 &&
      html`
        <section class="shelf-sec next-up" aria-labelledby="next-title">
          <header class="sec-head"><h2 id="next-title">다음에 칠 곡</h2></header>
          <div class="shelf">
            ${rest.map(({ piece }) => html`
              <button type="button" class="song" key=${piece.id} onClick=${() => onOpen(piece.id)}>
                <${Cover} name=${piece.cover} thumb=${true} />
                <b>${piece.title}</b>
                <small>${piece.origin}</small>
              </button>
            `)}
          </div>
        </section>
      `}
      <section class="shelf-sec books" aria-labelledby="books-title">
        <header class="sec-head"><h2 id="books-title">교본</h2></header>
        <div class="shelf">
          ${COURSES.map((course) => {
            const pieces = coursePieces(course);
            const done = pieces.filter((p) => store.progress(p).complete).length;
            const goal = course.soon && store.settings.level === course.id;
            return html`
              <button type="button" class="book" key=${course.id} onClick=${() => onBook(course.id)}>
                <span class=${`book-cover on-cover t-${course.cover}`}><${Cover} name=${course.cover} /><b>${course.title}</b></span>
                <small>${course.soon ? (goal ? '준비 중 · 배우던 교본' : '준비 중') : `${pieces.length}곡 중 ${done}곡 완료`}</small>
              </button>
            `;
          })}
        </div>
      </section>
    </div>
  `;
}
