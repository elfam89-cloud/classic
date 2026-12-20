// 프로토타입용 샘플 곡.
// 실제 교본(바이엘, 체르니)은 악보 제작이 끝나면 같은 형식으로 추가한다.
//
// 악보 표기법: 마디 하나가 문자열 하나.
//   "c4/q"      가온 도, 4분음표        "g4/h"   2분음표      "c4/w"  온음표
//   "e4/qd"     점4분음표               "d4/8"   8분음표      "r/q"   4분쉼표
//   "c3+e3/h"   화음(동시에 누르기)     "c4/q:1" 뒤의 숫자는 손가락 번호
// 선율은 모두 저작권이 끝난 민요와 고전 작품이고, 왼손 반주는 연습용으로 새로 붙였다.

// color = 교본마다 정해 둔 표지 색. 곡 목록의 번호 타일과 교본 표지에 쓴다.
export const BOOKS = [
  { id: 'warmup', title: '손풀기', note: '다섯 손가락 자리에서 손을 푸는 짧은 연습', color: '#FFD43A' },
  { id: 'tunes', title: '맛보기 곡', note: '누구나 아는 선율로 채점을 체험해요', color: '#FFA8C5' },
];

export const COMING = [
  { title: '바이엘', note: '처음 만나는 교본', color: '#FF8F6B' },
  { title: '체르니 100', note: '100번 연습곡', color: '#8BD36B' },
  { title: '체르니 30', note: '30번 연습곡', color: '#7DB4FF' },
];

const FIVE_UP_DOWN_RH = [
  'c4/q:1 d4/q:2 e4/q:3 f4/q:4',
  'g4/q:5 f4/q:4 e4/q:3 d4/q:2',
  'c4/q:1 d4/q:2 e4/q:3 f4/q:4',
  'g4/q:5 f4/q:4 e4/q:3 d4/q:2',
  'c4/w:1',
];

const FIVE_UP_DOWN_LH = [
  'c3/q:5 d3/q:4 e3/q:3 f3/q:2',
  'g3/q:1 f3/q:2 e3/q:3 d3/q:4',
  'c3/q:5 d3/q:4 e3/q:3 f3/q:2',
  'g3/q:1 f3/q:2 e3/q:3 d3/q:4',
  'c3/w:5',
];

export const PIECES = [
  {
    id: 'warmup-rh',
    book: 'warmup',
    title: '오른손 도레미파솔',
    origin: '손풀기 연습',
    tempo: 80,
    time: [4, 4],
    rh: FIVE_UP_DOWN_RH,
    lh: null,
    lesson: {
      goal: '다섯 손가락을 건반 다섯 개 위에 올려 두고, 한 음씩 고르게 누르기',
      points: [
        '엄지(1번)를 가온 도에 놓고 손가락 하나가 건반 하나를 맡아요.',
        '모든 음이 같은 크기로 들리게 쳐요. 4번과 5번 손가락이 작아지기 쉬워요.',
      ],
      steps: ['기다림 모드로 음 찾기', '박자 맞추기 60%', '80%', '100%'],
    },
  },
  {
    id: 'warmup-lh',
    book: 'warmup',
    title: '왼손 도레미파솔',
    origin: '손풀기 연습',
    tempo: 80,
    time: [4, 4],
    rh: null,
    lh: FIVE_UP_DOWN_LH,
    lesson: {
      goal: '왼손 다섯 손가락을 오른손만큼 고르게 움직이기',
      points: [
        '새끼손가락(5번)을 낮은 도에 놓아요. 왼손은 5번에서 시작해 1번으로 올라가요.',
        '낮은음자리표 악보를 다시 눈에 익히는 연습이기도 해요.',
      ],
      steps: ['기다림 모드로 음 찾기', '박자 맞추기 60%', '80%', '100%'],
    },
  },
  {
    id: 'warmup-both',
    book: 'warmup',
    title: '양손 도레미파솔',
    origin: '손풀기 연습',
    tempo: 72,
    time: [4, 4],
    rh: FIVE_UP_DOWN_RH,
    lh: FIVE_UP_DOWN_LH,
    lesson: {
      goal: '양손이 같은 음을 정확히 동시에 누르기',
      points: [
        '두 손의 손가락 번호가 서로 반대예요. 오른손 1번이 칠 때 왼손은 5번이 쳐요.',
        '두 음이 따로 들리면 한 손씩 다시 연습하고 돌아와요.',
      ],
      steps: ['오른손만', '왼손만', '양손 기다림 모드', '양손 박자 맞추기 60%'],
    },
  },
  {
    id: 'butterfly',
    book: 'tunes',
    title: '나비야',
    origin: '독일 민요',
    tempo: 100,
    time: [4, 4],
    rh: [
      'g4/q:5 e4/q:3 e4/h:3',
      'f4/q:4 d4/q:2 d4/h:2',
      'c4/q:1 d4/q:2 e4/q:3 f4/q:4',
      'g4/q:5 g4/q:5 g4/h:5',
      'g4/q e4/q e4/q e4/q',
      'f4/q d4/q d4/q d4/q',
      'c4/q e4/q g4/q g4/q',
      'e4/q e4/q e4/h',
      'd4/q d4/q d4/q d4/q',
      'd4/q e4/q f4/h',
      'e4/q e4/q e4/q e4/q',
      'e4/q f4/q g4/h',
      'g4/q e4/q e4/q e4/q',
      'f4/q d4/q d4/q d4/q',
      'c4/q e4/q g4/q g4/q',
      'e4/q e4/q e4/h',
    ],
    lh: [
      'c3/w:5', 'g3/w:1', 'c3/w:5', 'c3/w:5',
      'c3/w', 'g3/w', 'c3/w', 'c3/w',
      'g3/w', 'g3/w', 'c3/w', 'c3/w',
      'c3/w', 'g3/w', 'c3/w', 'c3/w',
    ],
    story: '독일 민요 「꼬마 한스(Hänschen klein)」의 선율이에요. 우리나라에서는 동요 「나비야」로 불려요.',
    lesson: {
      goal: '손을 옮기지 않고 다섯 손가락 자리 안에서 한 곡을 끝까지 치기',
      points: [
        '오른손은 도에서 솔까지만 써요. 첫 줄의 손가락 번호를 끝까지 그대로 지켜요.',
        '같은 음이 이어질 때 손가락을 건반에서 완전히 떼었다가 다시 눌러요.',
        '왼손 온음표는 네 박을 다 채워서 길게 눌러요.',
      ],
      steps: ['오른손만 기다림 모드', '오른손만 박자 맞추기 60%', '양손 60%', '양손 80%', '양손 100%'],
    },
  },
  {
    id: 'twinkle',
    book: 'tunes',
    title: '반짝반짝 작은 별',
    origin: '프랑스 민요',
    tempo: 100,
    time: [4, 4],
    rh: [
      'c4/q c4/q g4/q g4/q', 'a4/q a4/q g4/h', 'f4/q f4/q e4/q e4/q', 'd4/q d4/q c4/h',
      'g4/q g4/q f4/q f4/q', 'e4/q e4/q d4/h', 'g4/q g4/q f4/q f4/q', 'e4/q e4/q d4/h',
      'c4/q c4/q g4/q g4/q', 'a4/q a4/q g4/h', 'f4/q f4/q e4/q e4/q', 'd4/q d4/q c4/h',
    ],
    lh: [
      'c3/w', 'f3/h c3/h', 'f3/h c3/h', 'g3/h c3/h',
      'c3/h f3/h', 'c3/h g3/h', 'c3/h f3/h', 'c3/h g3/h',
      'c3/w', 'f3/h c3/h', 'f3/h c3/h', 'g3/h c3/h',
    ],
    story: '프랑스 민요 「아, 어머니께 말씀드릴게요」의 선율이에요. 모차르트가 이 선율로 열두 개의 변주곡(K. 265)을 썼어요.',
    lesson: {
      goal: '도에서 솔로 건너뛰는 음과 2분음표의 길이를 정확히 지키기',
      points: [
        '둘째 마디의 라는 다섯 손가락 자리에서 한 음 벗어나요. 미리 눈으로 확인해요.',
        '2분음표는 두 박이에요. 다음 음으로 서둘러 넘어가지 않아요.',
        '왼손은 두 박마다 음이 바뀌는 마디가 많아요. 오른손 셋째 박과 같이 눌러요.',
      ],
      steps: ['오른손만 기다림 모드', '왼손만 기다림 모드', '양손 60%', '양손 80%', '양손 100%'],
    },
  },
  {
    id: 'ode',
    book: 'tunes',
    title: '환희의 송가',
    origin: '베토벤 · 교향곡 9번 주제',
    tempo: 96,
    time: [4, 4],
    rh: [
      'e4/q:3 e4/q:3 f4/q:4 g4/q:5',
      'g4/q:5 f4/q:4 e4/q:3 d4/q:2',
      'c4/q:1 c4/q:1 d4/q:2 e4/q:3',
      'e4/qd:3 d4/8:2 d4/h:2',
      'e4/q e4/q f4/q g4/q',
      'g4/q f4/q e4/q d4/q',
      'c4/q c4/q d4/q e4/q',
      'd4/qd c4/8 c4/h',
    ],
    lh: [
      'c3/w:5', 'c3/h:5 g3/h:1', 'c3/w:5', 'c3/h:5 g3/h:1',
      'c3/w', 'c3/h g3/h', 'c3/w', 'g3/h c3/h',
    ],
    story: '베토벤 교향곡 9번 「합창」 4악장의 주제예요. 1824년 빈에서 초연됐고, 그때 베토벤은 청력을 거의 잃은 상태였어요.',
    lesson: {
      goal: '점4분음표와 8분음표가 이어지는 리듬을 정확히 치기',
      points: [
        '넷째 마디와 마지막 마디의 점4분음표는 한 박 반이에요. 속으로 "하나 둘-" 하고 센 다음 짧은 음을 쳐요.',
        '선율이 한 음씩 차례로 움직여요. 손가락 번호만 지키면 손을 옮길 일이 없어요.',
      ],
      steps: ['오른손만 기다림 모드', '오른손만 박자 맞추기 60%', '양손 60%', '양손 80%', '양손 100%'],
    },
  },
];

export function findPiece(id) {
  return PIECES.find((p) => p.id === id) || null;
}
