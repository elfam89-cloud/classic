// 앱의 시작점: 화면 이동, 피아노 연결, 연습 시간 기록.

import { html, render, useState, useEffect, useLayoutEffect, useRef } from './lib.js';
import { findPiece } from './data/pieces.js';
import { input } from './io/input.js';
import { attachKeyboard } from './io/keys.js';
import { midiSupported, connectMidi } from './io/midi.js';
import { synth } from './io/synth.js';
import { store } from './store.js';
import { Shell } from './ui/Shell.js';
import { HomeTab, stepNow, upcoming } from './ui/Home.js';
import { BooksTab } from './ui/Books.js';
import { RecordsTab } from './ui/Records.js';
import { SettingsTab } from './ui/Settings.js';
import { PiecePage } from './ui/Piece.js';
import { Practice } from './ui/Practice.js';
import { Onboarding } from './ui/Onboarding.js';
import { ConnectSheet } from './ui/Connect.js';
import { loadVex } from './ui/ScoreView.js';

// 건반과 건반 사이가 이 시간보다 길면 쉬는 중으로 보고 연습 시간에 넣지 않는다.
const IDLE_GAP_MS = 10_000;
const HOME = { tab: 'home', course: 'first', stack: [] };

// 지금 화면의 위치. 미리보기 페이지가 새 버전으로 바뀔 때 같은 곳으로 돌아오기 위해 기억해 둔다.
let place = HOME;

// 휴대폰의 '뒤로' 버튼과 화면 쓸어 넘기기가 앱을 닫지 않고 앞 화면으로 가도록, 화면을 옮길 때 브라우저 기록도 함께 쌓는다.
// (아래에서 올라오는 창은 parts.js의 Sheet, 첫 질문은 Onboarding.js가 스스로 쌓는다.)
// 미리보기 틀처럼 기록을 쓸 수 없는 곳에서는 조용히 넘어간다.
function remember(how, { stack, tab }, pushed) {
  try {
    window.history[how]({ stack, tab, pushed }, '');
  } catch {
    // 기록을 쓸 수 없는 환경
  }
}
const pushedHere = () => !!window.history.state?.pushed;
try {
  window.history.scrollRestoration = 'manual'; // 스크롤 위치는 앱이 직접 기억한다
} catch {
  // 위와 같음
}

/** 새로고침해도 보던 화면이 그대로 나오게, 브라우저 기록에 적어 둔 위치를 읽는다. */
function lastPlace() {
  const { stack = [], tab = 'home' } = window.history.state || {};
  return { tab, stack: stack.filter((s) => findPiece(s.id)).map(({ listen, ...screen }) => screen) };
}

function App({ saved }) {
  // stack = 탭 위에 쌓인 화면들. { name: 'piece', id } 또는 { name: 'practice', id, step, listen }
  const [nav, setNav] = useState(() => ({ ...HOME, ...lastPlace(), ...saved }));
  const [midi, setMidi] = useState({ status: midiSupported() ? 'idle' : 'unsupported', devices: [] });
  const [connecting, setConnecting] = useState(false);
  const [, redraw] = useState(0);
  const scrolls = useRef({});

  const top = nav.stack[nav.stack.length - 1];
  const piece = top && findPiece(top.id);
  const key = top ? `${nav.stack.length}:${top.name}:${top.id}` : `tab:${nav.tab}:${nav.course}`;
  const keyNow = useRef(key);

  useEffect(() => store.subscribe(() => redraw((n) => n + 1)), []);
  useEffect(() => attachKeyboard(), []);
  useEffect(() => {
    place = nav;
  }, [nav]);

  // 화면마다 스크롤 위치를 기억했다가 돌아오면 되돌린다.
  useLayoutEffect(() => {
    keyNow.current = key;
    window.scrollTo(0, scrolls.current[key] || 0);
  }, [key]);
  const go = (change) => {
    scrolls.current[keyNow.current] = window.scrollY;
    store.flush();
    setNav((prev) => ({ ...prev, ...(typeof change === 'function' ? change(prev) : change) }));
  };
  const goNow = useRef(go);
  goNow.current = go;
  /** 새 화면으로. '뒤로'를 누르면 지금 화면으로 돌아온다. */
  const travel = (change) => {
    remember('pushState', { ...nav, ...change }, true);
    go(change);
  };
  /** 지금 화면을 다른 화면으로 바꿔치기. '뒤로'를 눌러도 지금 화면은 나오지 않는다. */
  const replace = (change) => {
    remember('replaceState', { ...nav, ...change }, pushedHere());
    go(change);
  };
  const push = (screen) => {
    if (screen.name === 'piece') delete scrolls.current[`${nav.stack.length + 1}:piece:${screen.id}`];
    travel({ stack: [...nav.stack, screen] });
  };
  const back = () => (pushedHere() ? window.history.back() : replace({ stack: nav.stack.slice(0, -1) }));
  // 홈이 아닌 탭에서 '뒤로'를 누르면 홈으로 간다. 탭끼리 옮긴 것은 쌓지 않는다.
  const openTab = (tab, course = nav.course) => {
    if (tab === nav.tab) return go({ course });
    if (tab === 'home' && pushedHere()) return window.history.back();
    return nav.tab === 'home' ? travel({ tab, course }) : replace({ tab, course });
  };

  // 기록을 여러 칸 되감은 다음에 할 일. 되감기는 잠시 뒤에 끝나므로 popstate에서 이어서 한다.
  const pending = useRef(null);
  const rewind = (steps, then) => {
    if (steps < 1 || !pushedHere()) return then();
    pending.current = then;
    return window.history.go(-steps);
  };
  // 다음 곡으로: 끝낸 곡의 화면들은 기록에서도 걷어 낸다. 뒤로 가면 끝낸 곡이 아니라 홈이 나온다.
  const openNext = (id) => {
    delete scrolls.current[`1:piece:${id}`];
    rewind(nav.stack.length - 1, () => replace({ stack: [{ name: 'piece', id }] }));
  };
  useEffect(() => {
    remember('replaceState', nav, pushedHere());
    const onPop = (e) => {
      if (pending.current) {
        const then = pending.current;
        pending.current = null;
        then();
        return;
      }
      const { stack = [], tab = 'home' } = e.state || {};
      setConnecting(false);
      goNow.current({ stack, tab });
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    let lastNote = 0;
    const off = input.on((event) => {
      // 디지털피아노는 스스로 소리를 내므로, 화면 건반과 자판으로 친 음만 앱이 울린다.
      if (event.source !== 'midi') {
        if (event.type === 'on') synth.noteOn(event.pitch, event.velocity);
        else synth.noteOff(event.pitch);
      }
      if (event.type === 'on') {
        const now = performance.now();
        if (lastNote && now - lastNote < IDLE_GAP_MS) store.addSeconds((now - lastNote) / 1000);
        lastNote = now;
      }
    });
    const saver = setInterval(() => store.flush(), 5000);
    const onHide = () => document.visibilityState === 'hidden' && store.flush();
    document.addEventListener('visibilitychange', onHide);
    return () => {
      off();
      clearInterval(saver);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, []);

  const connect = async () => {
    setMidi({ status: 'asking', devices: [] });
    try {
      await connectMidi((devices) => setMidi({ status: devices.length ? 'connected' : 'empty', devices }));
    } catch {
      setMidi({ status: 'blocked', devices: [] });
    }
  };

  const openPiece = (id) => push({ name: 'piece', id });
  const startStep = (id, step) => push({ name: 'practice', id, step });
  const listen = (id) => push({ name: 'practice', id, step: stepNow(findPiece(id)).step.id, listen: true });
  const openConnect = () => setConnecting(true);

  // 화면이 바뀌면 화면 읽기 프로그램과 자판 사용자가 새 화면의 제목부터 시작하게 한다. 탭을 바꿀 때는 탭 버튼에 그대로 둔다.
  const { onboarded } = store.settings;
  const screenKey = top ? key : 'tab';
  const firstScreen = useRef(true);
  useLayoutEffect(() => {
    document.title = piece ? `${piece.title} · 다시, 피아노` : '다시, 피아노';
    if (firstScreen.current) {
      firstScreen.current = false;
      return;
    }
    const heading = document.querySelector('#app h1');
    if (!heading) return;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }, [screenKey, onboarded]);

  if (!onboarded) {
    const onDone = (begin, answers, steps) =>
      rewind(steps, () => {
        store.set({ ...answers, onboarded: true });
        if (!begin) return replace(HOME);
        travel({ stack: [{ name: 'piece', id: upcoming(1)[0].piece.id }] });
        // 디지털피아노가 있다고 답한 사람에게는 치기 전에 연결부터 안내한다.
        if (store.settings.piano === 'digital' && midi.status !== 'connected') setConnecting(true);
      });
    return html`<${Onboarding} onDone=${onDone} />`;
  }

  let screen;
  if (piece && top.name === 'practice') {
    const nextPiece = upcoming(2).map((e) => e.piece).find((p) => p.id !== piece.id && !store.progress(p).complete) || null;
    screen = html`<${Practice}
      key=${`${piece.id}:${nav.stack.length}`}
      piece=${piece}
      stepId=${top.step}
      listen=${top.listen}
      midi=${midi}
      nextPiece=${nextPiece}
      onClose=${back}
      onNextPiece=${openNext}
    />`;
  } else if (piece) {
    screen = html`<${PiecePage} key=${piece.id} piece=${piece} onBack=${back} onStart=${startStep} onListen=${listen} />`;
  } else {
    const tabs = {
      home: () => html`<${HomeTab}
        midi=${midi}
        onConnect=${openConnect}
        onOpen=${openPiece}
        onStart=${startStep}
        onBook=${(course) => openTab('books', course)}
        onRecords=${() => openTab('records')}
      />`,
      books: () => html`<${BooksTab} courseId=${nav.course} onCourse=${(course) => go({ course })} onOpen=${openPiece} onStart=${startStep} />`,
      records: () => html`<${RecordsTab} onOpen=${openPiece} onPlay=${() => openPiece(upcoming(1)[0].piece.id)} />`,
      settings: () => html`<${SettingsTab} midi=${midi} onConnect=${openConnect} />`,
    };
    screen = html`<${Shell} tab=${nav.tab} onTab=${(tab) => openTab(tab)}>${(tabs[nav.tab] || tabs.home)()}<//>`;
  }

  return html`${screen}${connecting && html`<${ConnectSheet} midi=${midi} onConnect=${connect} onClose=${() => setConnecting(false)} />`}`;
}

// 폰과 태블릿은 화면을 한 번 누른 뒤에야 소리를 낼 수 있다. 첫 터치에서 소리 장치를 미리 켜 둔다.
for (const type of ['pointerup', 'touchend', 'click', 'keydown']) {
  window.addEventListener(type, () => synth.ensure(), { once: true, passive: true });
}

// 자동 점검에서 건반 입력을 흉내 내기 위한 통로
window.__dasi = { input, store };

function start(saved) {
  document.querySelector('.boot')?.remove();
  render(html`<${App} saved=${saved?.place} />`, document.getElementById('app'));
  loadVex().catch(() => {}); // 악보 그리는 도구는 첫 화면을 띄운 다음에 받아 둔다
}

// claude.ai 미리보기 안에서는 새 버전이 올라오면 화면이 새로 열린다. 그때 보던 곳을 이어서 보여 준다.
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ place: { ...place, stack: place.stack.map(({ listen, ...screen }) => screen) } }));
if (hot?.ready) hot.ready(start);
else start(hot?.data ?? {});
