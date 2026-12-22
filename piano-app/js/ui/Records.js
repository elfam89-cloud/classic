// 기록 탭: 한 달 달력(친 날에는 그날 친 곡의 표지가 붙는다)과 그날의 연주 목록.

import { html, useState } from '../lib.js';
import { describeStep, findPiece } from '../data/pieces.js';
import { rangeName } from '../engine/notation.js';
import { dayKey, store } from '../store.js';
import { Cover, IconButton, minutes } from './parts.js';
import { Back, Next, Play } from './icons.js';

const WEEK = ['월', '화', '수', '목', '금', '토', '일'];
const clock = (at) => new Intl.DateTimeFormat('ko-KR', { hour: 'numeric', minute: '2-digit' }).format(at);

function Runs({ runs, onOpen }) {
  return html`
    <ul class="runs">
      ${runs.map((run) => {
        const piece = findPiece(run.pieceId);
        if (!piece) return null;
        const name = describeStep(piece, run).title;
        const part = run.range ? `, ${rangeName(run.range)}` : '';
        return html`
          <li key=${run.at}>
            <button type="button" class="song-row" onClick=${() => onOpen(piece.id)}>
              <${Cover} name=${piece.cover} thumb=${true} />
              <span class="text"><b>${piece.title}</b><small>${name}${part}</small></span>
              <span class="run-score"><b>${run.score}점</b><small>${clock(run.at)}</small></span>
            </button>
          </li>
        `;
      })}
    </ul>
  `;
}

export function RecordsTab({ onOpen, onPlay }) {
  const now = new Date();
  const [month, setMonth] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [picked, setPicked] = useState(dayKey());

  const days = store.month(month.y, month.m);
  const real = days.filter(Boolean);
  const practiced = real.filter((d) => d.practiced);
  const total = minutes(real.reduce((sum, d) => sum + d.seconds, 0));
  const thisMonth = month.y === now.getFullYear() && month.m === now.getMonth();
  const move = (by) => {
    const d = new Date(month.y, month.m + by, 1);
    setMonth({ y: d.getFullYear(), m: d.getMonth() });
    setPicked(null);
  };
  const day = real.find((d) => d.key === picked);
  const runs = picked ? store.runsOn(picked) : [];
  const never = !store.history().length && !practiced.length;

  return html`
    <header class="page-head"><h1>기록</h1></header>

    <dl class="totals">
      <div><dt>${thisMonth ? '이번 달 연습' : `${month.m + 1}월 연습`}</dt><dd>${total}<small>분</small></dd></div>
      <div><dt>연습한 날</dt><dd>${practiced.length}<small>일</small></dd></div>
      ${thisMonth && html`<div><dt>연속 연습</dt><dd>${store.streak()}<small>일</small></dd></div>`}
    </dl>

    <div class="records-grid">
      <section class="calendar" aria-label="연습 달력">
        <header class="month-head">
          <h2>${month.y !== now.getFullYear() ? `${month.y}년 ` : ''}${month.m + 1}월</h2>
          <${IconButton} label="이전 달" onClick=${() => move(-1)}><${Back} size=${20} /><//>
          <${IconButton} label="다음 달" disabled=${thisMonth} onClick=${() => move(1)}><${Next} size=${20} /><//>
        </header>
        <div class="weekdays" aria-hidden="true">${WEEK.map((w) => html`<span>${w}</span>`)}</div>
        <div class="days">
          ${days.map((d, i) => {
            if (!d) return html`<span key=${`x${i}`}></span>`;
            const cover = d.practiced ? store.coverOf(d.key, findPiece) || 'first' : null;
            const classes = ['day', d.today && 'today', cover && `t-${cover}`, cover && 'on', d.key === picked && 'picked'];
            return html`
              <button
                key=${d.key}
                type="button"
                class=${classes.filter(Boolean).join(' ')}
                disabled=${d.future && !d.today}
                aria-pressed=${d.key === picked}
                aria-current=${d.today ? 'date' : null}
                aria-label=${`${month.m + 1}월 ${d.day}일 ${d.weekday}요일${d.practiced ? `, ${minutes(d.seconds)}분 연습` : ''}`}
                onClick=${() => setPicked(d.key)}
              >
                ${cover && html`<${Cover} name=${cover} thumb=${true} />`}
                <span>${d.day}</span>
              </button>
            `;
          })}
        </div>
      </section>

      <section class="day-log" aria-live="polite">
        ${never
          ? html`
              <div class="empty">
                <h2>아직 연주 기록이 없어요</h2>
                <p>한 곡을 끝까지 치면 달력에 그 곡의 표지가 붙어요.</p>
                <button type="button" class="btn primary" onClick=${onPlay}><${Play} size=${18} />지금 치러 가기</button>
              </div>
            `
          : day
            ? html`
                <header class="sec-head"><h2>${day.today ? '오늘' : `${month.m + 1}월 ${day.day}일`}</h2><p>${day.practiced ? `${minutes(day.seconds)}분, ${day.runs}번 연주` : ''}</p></header>
                ${runs.length
                  ? html`<${Runs} runs=${runs} onOpen=${onOpen} />`
                  : html`<p class="soft-text">${day.runs ? '오래된 연주는 시간과 횟수만 남아 있어요.' : day.today ? '오늘은 아직 끝까지 친 곡이 없어요.' : '이날은 끝까지 친 곡이 없어요.'}</p>`}
              `
            : html`<p class="soft-text">날짜를 누르면 그날 친 곡이 나와요.</p>`}
      </section>
    </div>
  `;
}
