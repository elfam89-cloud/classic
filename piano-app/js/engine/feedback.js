// 선생님 한마디: 채점 결과를 "칭찬 1개 + 고칠 점 + 다음 연습 제안"으로 바꾼다.
// 지금은 정해진 규칙으로 문장을 고른다. AI 선생님(음성)은 서버가 붙는 다음 단계에서 이 자리를 대신한다.

/**
 * @param {{score: object, speed: number, hands: 'both'|'rh'|'lh', hasBoth: boolean, passed: boolean, grapes: number}} run
 * @returns {{praise: string, fix: string, next: string}}
 */
export function teacherNote({ score, speed, hands, hasBoth, passed, grapes }) {
  return score.mode === 'wait' ? waitNote(score) : tempoNote({ score, speed, hands, hasBoth, passed, grapes });
}

function waitNote(score) {
  const praise =
    score.pitch >= 90
      ? '음을 거의 다 한 번에 짚었어요.'
      : score.pitch >= 70
        ? '대부분의 음을 한 번에 찾았어요.'
        : '천천히 끝까지 찾아냈어요. 그게 연습이에요.';

  const fix = score.worstMeasure
    ? `${score.worstMeasure.measure + 1}마디에서 건반을 가장 많이 헷갈렸어요.`
    : '틀린 건반이 하나도 없었어요.';

  const next =
    score.pitch >= 90
      ? '이제 박자 맞추기로 넘어가서 포도알을 받아 봐요. 속도는 60%부터요.'
      : '같은 모드로 한 번 더 쳐서 손에 익혀요.';

  return { praise, fix, next };
}

function tempoNote({ score, speed, hands, hasBoth, passed, grapes }) {
  const { counts, noteCount } = score;

  let praise;
  if (score.total >= 95) praise = '음정도 박자도 흠잡을 데가 거의 없어요.';
  else if (score.total >= 80) praise = score.pitch >= score.rhythm ? '음을 정확하게 짚었어요.' : '박자를 고르게 지켰어요.';
  else if (score.total >= 60) praise = '끝까지 멈추지 않고 쳤어요. 그게 제일 중요해요.';
  else praise = '처음엔 누구나 이래요. 한 번 쳐 본 것만으로 손이 기억하기 시작해요.';

  const fixes = [];
  if (score.worstMeasure && score.worstMeasure.errors >= 2) {
    fixes.push(`${score.worstMeasure.measure + 1}마디에서 가장 많이 흔들렸어요.`);
  }
  if (counts.miss / noteCount > 0.2) {
    fixes.push('놓친 음이 많아요. 건반을 보지 말고 악보를 따라가 봐요.');
  } else if (score.drift <= -0.05) {
    fixes.push('뒤로 갈수록 빨라졌어요.');
  } else if (score.drift >= 0.05) {
    fixes.push('뒤로 갈수록 느려졌어요.');
  } else if (score.meanDelta >= 0.06) {
    fixes.push('전체적으로 조금 늦게 눌렀어요. 다음 음을 미리 눈으로 봐 두세요.');
  } else if (score.meanDelta <= -0.06) {
    fixes.push('전체적으로 조금 서둘렀어요. 메트로놈 소리를 듣고 눌러 봐요.');
  } else if (counts.wrong > 0) {
    fixes.push('다른 건반을 누른 곳이 있어요.');
  }
  // 큰 흐름에는 문제가 없지만 아쉬운 음이 한두 개 있을 때
  if (!fixes.length && score.worstMeasure) {
    fixes.push(`${score.worstMeasure.measure + 1}마디에 아쉬운 음이 있었어요.`);
  }
  const fix = fixes.length ? fixes.slice(0, 2).join(' ') : '고칠 곳을 찾기 어려워요.';

  let next;
  if (!passed) {
    if (speed > 0.6) next = '속도를 한 단계 낮춰서 다시 쳐 봐요.';
    else if (hasBoth && hands === 'both') next = '한 손씩 따로 연습한 다음 양손으로 돌아와요.';
    else next = '기다림 모드로 음부터 다시 익혀요.';
  } else if (speed < 1) {
    next = '이제 속도를 한 단계 올려 봐요.';
  } else if (grapes < 10) {
    next = `포도알 ${10 - grapes}개만 더 채우면 이 곡은 끝이에요.`;
  } else {
    next = '포도송이를 다 채웠어요. 다음 곡으로 넘어가요.';
  }

  return { praise, fix, next };
}
