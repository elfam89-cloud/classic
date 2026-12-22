// 처음 켰을 때: 앱 소개 한 장과 질문 세 개. 언제든 건너뛸 수 있고, 답은 설정에서 바꿀 수 있다.

import { html, useEffect, useRef, useState } from '../lib.js';
import { Cover, IconButton } from './parts.js';
import { Back, Check } from './icons.js';
import { GOALS, LEVELS, PIANOS } from './Settings.js';

const COVERS = { beyer: 'beyer', czerny100: 'czerny100', czerny30: 'czerny30', forgot: 'first' };
const GOAL_NOTES = { 5: '손만 풀어도 충분해요', 10: '한 단계를 천천히', 15: '가장 무난한 시작', 30: '한 곡을 깊게', 60: '학원 다니던 때처럼' };

const QUESTIONS = [
  { key: 'level', title: '예전에 어디까지\n배웠나요?', note: '지금은 모두 첫걸음부터 시작해요. 고른 교본은 악보를 준비하고 있어요.', options: LEVELS.map(([id, name]) => [id, name, null, COVERS[id]]) },
  { key: 'piano', title: '어떤 피아노로\n연습하나요?', note: '나중에 설정에서 바꿀 수 있어요.', options: PIANOS },
  { key: 'goalMinutes', title: '하루에 얼마나\n칠까요?', note: '짧아도 자주 치는 편이 손에 빨리 익어요.', options: GOALS.map(([id, name]) => [id, name, GOAL_NOTES[id]]) },
];

export function Onboarding({ onDone }) {
  const [page, setPage] = useState(-1);
  const [answers, setAnswers] = useState({ level: null, piano: null, goalMinutes: null });
  const heading = useRef(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    if (page >= 0) heading.current?.focus({ preventScroll: true });
  }, [page]);

  // 질문을 넘길 때마다 브라우저 기록을 쌓아서, 기기의 '뒤로' 버튼으로 앞 질문에 돌아갈 수 있게 한다.
  const leaving = useRef(false);
  const steps = () => window.history.state?.ask || 0;
  const forward = () => {
    try {
      window.history.pushState({ ...window.history.state, pushed: true, ask: page + 2 }, '');
    } catch {
      // 기록을 쓸 수 없는 환경
    }
    setPage(page + 1);
  };
  const backward = () => (steps() ? window.history.back() : setPage(page - 1));
  useEffect(() => {
    const onPop = () => leaving.current || setPage(steps() - 1);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const done = (start) => {
    leaving.current = true;
    onDone(start, Object.fromEntries(Object.entries(answers).filter(([, value]) => value !== null)), steps());
  };

  if (page < 0) {
    return html`
      <div class="welcome">
        <picture>
          <source media="(orientation: landscape)" srcset="assets/covers/welcome-wide.webp" />
          <img src="assets/covers/welcome.webp" alt="" />
        </picture>
        <div class="welcome-text">
          <h1>다시, <br />피아노</h1>
          <p>어릴 때 치다 만 그 피아노,<br />악보를 보며 한 단계씩 다시 쳐요.</p>
          <div class="welcome-go">
            <button type="button" class="btn primary" onClick=${forward}>시작하기</button>
            <button type="button" class="text-btn" onClick=${() => done(false)}>둘러보기</button>
          </div>
        </div>
      </div>
    `;
  }

  const q = QUESTIONS[page];
  const last = page === QUESTIONS.length - 1;
  return html`
    <div class="ask">
      <header class="bar">
        <${IconButton} label="뒤로" onClick=${backward}><${Back} /><//>
        <div class="ask-progress" role="img" aria-label=${`질문 ${QUESTIONS.length}개 중 ${page + 1}번째`}>${QUESTIONS.map((_, i) => html`<i class=${i <= page ? 'on' : ''}></i>`)}</div>
        <button type="button" class="text-btn" onClick=${() => done(false)}>건너뛰기</button>
      </header>
      <div class="ask-body" key=${q.key}>
        <h1 tabindex="-1" ref=${heading}>${q.title.split('\n').map((line) => html`<span>${line} </span>`)}</h1>
        <p>${q.note}</p>
        <div class=${`options ${q.options[0][3] ? 'with-covers' : ''}`} role="group" aria-label=${q.title.replace('\n', ' ')}>
          ${q.options.map(([id, name, note, cover]) => html`
            <button type="button" key=${id} aria-pressed=${answers[q.key] === id} onClick=${() => setAnswers({ ...answers, [q.key]: id })}>
              ${cover && html`<${Cover} name=${cover} thumb=${true} />`}
              <span><b>${name}</b>${note && html`<small>${note}</small>`}</span>
              <${Check} size=${18} class="tick" />
            </button>
          `)}
        </div>
      </div>
      <footer class="ask-foot">
        <button type="button" class="btn primary" disabled=${answers[q.key] === null} onClick=${() => (last ? done(true) : forward())}>${last ? '첫 곡 치러 가기' : '다음'}</button>
      </footer>
    </div>
  `;
}
