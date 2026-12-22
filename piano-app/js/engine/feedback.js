// 연주가 끝난 뒤의 짧은 코멘트. 잘한 점이나 가장 고칠 점 하나를 제목으로, 바로 해 볼 수 있는 방법 하나를 설명으로 준다.
// 지금은 정해진 규칙으로 고른다. AI 선생님은 서버가 붙는 다음 단계에서 이 자리를 대신한다.

/**
 * @param {{score: object, speed: number, hands: 'both'|'rh'|'lh', hasBoth: boolean}} run
 * @returns {{title: string, detail: string}}
 */
export function coachNote({ score, speed, hands, hasBoth }) {
  return score.mode === 'wait' ? waitNote(score) : tempoNote(score, { speed, hands, hasBoth });
}

const bar = (worst) => `${worst.measure + 1}마디`;

function waitNote(score) {
  if (score.pitch === 100) return { title: '한 번도 틀리지 않았어요', detail: '음은 다 익혔어요. 이제 메트로놈에 맞춰 천천히 쳐 보세요.' };
  if (score.pitch >= 90) return { title: `${bar(score.worstMeasure)}만 다시 보면 돼요`, detail: '나머지 음은 한 번에 찾았어요. 헷갈린 마디의 손가락 번호를 확인해 보세요.' };
  if (score.pitch >= 70) return { title: '음을 거의 다 찾았어요', detail: `${bar(score.worstMeasure)}에서 가장 많이 헤맸어요. 그 마디만 두세 번 반복하면 이어져요.` };
  return { title: '끝까지 다 찾아냈어요', detail: '지금은 속도보다 자리를 익히는 때예요. 같은 단계를 한 번 더 쳐 보세요.' };
}

function tempoNote(score, { speed, hands, hasBoth }) {
  const { counts, noteCount, worstMeasure } = score;
  const missed = counts.miss / noteCount;

  if (missed > 0.3) {
    if (speed > 0.6) return { title: '아직 조금 빨라요', detail: '속도를 한 단계 낮추면 놓친 음이 보이기 시작해요.' };
    if (hasBoth && hands === 'both') return { title: '한 손씩 나눠서 쳐 보세요', detail: '오른손과 왼손을 따로 익힌 다음 합치면 훨씬 쉬워져요.' };
    return { title: '음부터 익히고 올게요', detail: '음 익히기 단계에서는 맞는 건반을 칠 때까지 악보가 기다려 줘요.' };
  }
  if (score.drift <= -0.05) return { title: '뒤로 갈수록 빨라졌어요', detail: '익숙한 마디에서 서두르기 쉬워요. 메트로놈 소리를 듣고 나서 눌러 보세요.' };
  if (score.drift >= 0.05) return { title: '뒤로 갈수록 느려졌어요', detail: '치면서 눈은 한 음 앞을 보세요. 손이 다음 자리를 미리 찾아가요.' };
  if (score.meanDelta >= 0.06) return { title: '조금씩 늦게 들어갔어요', detail: '건반을 누르는 순간이 메트로놈과 겹치게, 손을 미리 올려 두세요.' };
  if (score.meanDelta <= -0.06) return { title: '조금씩 서둘렀어요', detail: '긴 음표를 끝까지 누르면 다음 음이 제자리를 찾아요.' };
  if (counts.wrong / noteCount > 0.1) return { title: '옆 건반을 자주 눌렀어요', detail: `손을 옮기지 말고 손가락 번호대로 쳐 보세요.${worstMeasure ? ` ${bar(worstMeasure)}부터 확인하면 좋아요.` : ''}` };
  if (score.total >= 95) return { title: '음정도 박자도 정확했어요', detail: speed < 1 ? '이 느낌 그대로 속도를 한 단계 올려 보세요.' : '원래 빠르기로 완성했어요. 다음 곡으로 넘어가도 좋아요.' };
  if (worstMeasure && worstMeasure.errors >= 1) return { title: `${bar(worstMeasure)}에서 흔들렸어요`, detail: '그 마디와 바로 앞 마디를 묶어서 세 번만 반복해 보세요.' };
  return { title: '안정적으로 쳤어요', detail: '한 번 더 치면 손이 더 편해져요.' };
}
