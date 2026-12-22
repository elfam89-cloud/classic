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

// 휴대폰의 '뒤로' 버튼과 화면 쓸어 넘기기가 앱을 닫지 않고 앞 화면으로 가도록, 화면을 쌓을 때 브라우저 기록도 함께 쌓는다.
// 미리보기 틀처럼 기록을 쓸 수 없는 곳에서는 조용히 넘어간다.
function remember(how, stack, pushed) {
  try {
    window.history[how]({ stack, pushed }, '');
    return true;
  } catch {
    return false;
  }
}
const pushedHere = () => !!window.history.state?.pushed;

function App({ saved }) {
  // stack = 탭 위에 쌓인 화면들. { name: 'piece', id } 또는 { name: 'practice', id, step, listen }
  const [nav, setNav] = useState({ ...HOME, ...saved });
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
  const travel = (stack) => {
    remember('pushState', stack, true);
    go({ stack });
  };
  const push = (screen) => {
    if (screen.name === 'piece') delete scrolls.current[`${nav.stack.length + 1}:piece:${screen.id}`];
    travel([...nav.stack, screen]);
  };
  const back = () => (pushedHere() ? window.history.back() : go((prev) => ({ stack: prev.stack.slice(0, -1) })));
  // 다음 곡으로: 끝낸 곡의 화면들은 기록에서도 걷어 낸다. 뒤로 가면 끝낸 곡이 아니라 홈이 나온다.
  const swap = useRef(null);
  const openNext = (id) => {
    const stack = [{ name: 'piece', id }];
    if (nav.stack.length > 1 && pushedHere()) {
      swap.current = stack;
      window.history.go(1 - nav.stack.length);
    } else {
      remember('replaceState', stack, pushedHere());
      go({ stack });
    }
  };
  useEffect(() => {
    remember('replaceState', nav.stack, false);
    const onPop = (e) => {
      const stack = swap.current || e.state?.stack || [];
      if (swap.current) remember('replaceState', stack, true);
      swap.current = null;
      setConnecting(false);
      goNow.current({ stack });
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
    const onDone = (begin) => {
      if (!begin) return go(HOME);
      travel([{ name: 'piece', id: upcoming(1)[0].piece.id }]);
      // 디지털피아노가 있다고 답한 사람에게는 치기 전에 연결부터 안내한다.
      if (store.settings.piano === 'digital' && midi.status !== 'connected') setConnecting(true);
    };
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
        onBook=${(course) => go({ tab: 'books', course })}
        onRecords=${() => go({ tab: 'records' })}
      />`,
      books: () => html`<${BooksTab} courseId=${nav.course} onCourse=${(course) => go({ course })} onOpen=${openPiece} onStart=${startStep} />`,
      records: () => html`<${RecordsTab} onOpen=${openPiece} onPlay=${() => openPiece(upcoming(1)[0].piece.id)} />`,
      settings: () => html`<${SettingsTab} midi=${midi} onConnect=${openConnect} />`,
    };
    screen = html`<${Shell} tab=${nav.tab} onTab=${(tab) => go({ tab })}>${(tabs[nav.tab] || tabs.home)()}<//>`;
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
