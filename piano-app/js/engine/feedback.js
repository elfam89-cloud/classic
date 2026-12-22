// 연주가 끝난 뒤의 짧은 코멘트. 잘한 점이나 가장 고칠 점 하나를 제목으로, 바로 해 볼 수 있는 방법 하나를 설명으로 준다.
// 지금은 정해진 규칙으로 고른다. AI 선생님은 서버가 붙는 다음 단계에서 이 자리를 대신한다.

import { barName } from './notation.js';

/**
 * range = 구간 연습이면 그 마디 범위, complete = 이번 연주까지 포함해 곡의 모든 단계를 끝냈는가, hasNext = 아직 안 끝낸 다른 곡이 있는가
 * @param {{score: object, speed: number, hands: 'both'|'rh'|'lh', hasBoth: boolean, range?: object|null, complete?: boolean, hasNext?: boolean}} run
 * @returns {{title: string, detail: string}}
 */
export function coachNote({ score, ...run }) {
  return score.mode === 'wait' ? waitNote(score, run) : tempoNote(score, run);
}

const bar = (worst) => barName(worst.measure);
const JOIN = '이제 처음부터 이어서 쳐 보세요.';

function waitNote(score, { range }) {
  if (score.pitch === 100) return { title: '한 번도 틀리지 않았어요', detail: range ? JOIN : '음은 다 익혔어요. 이제 메트로놈에 맞춰 천천히 쳐 보세요.' };
  if (score.pitch >= 90) return { title: `${bar(score.worstMeasure)}부터 다시 보세요`, detail: '거의 다 한 번에 찾았어요. 막혔던 음은 건반에 뜨는 손가락 번호를 따라 쳐 보세요.' };
  if (score.pitch >= 70) return { title: '음을 대부분 한 번에 찾았어요', detail: `${bar(score.worstMeasure)}에서 가장 많이 헤맸어요. 그 마디만 두세 번 반복해 보세요.` };
  return { title: '끝까지 다 찾아냈어요', detail: `지금은 속도보다 자리를 익히는 때예요. ${range ? '이 구간을 한두 번 더 쳐 보세요.' : '다음 단계가 어려우면 돌아와서 한 번 더 치세요.'}` };
}

function perfectDetail({ speed, hands, hasBoth, range, complete, hasNext = true }) {
  if (range) return JOIN;
  if (hasBoth && hands !== 'both') return speed < 1 ? '다음 단계로 넘어가도 좋아요.' : '이제 양손으로 합쳐 보세요.';
  if (speed < 1) return '다음 단계로 넘어가도 좋아요.';
  if (!complete) return '원래 빠르기로 쳤어요. 남은 단계도 이어서 해 보세요.';
  return hasNext ? '원래 빠르기로 완성했어요. 다음 곡으로 넘어가도 좋아요.' : '첫걸음의 곡을 모두 끝냈어요. 좋아하는 곡을 골라 다시 쳐 보세요.';
}

function tempoNote(score, run) {
  const { counts, noteCount, worstMeasure } = score;
  const missed = counts.miss / noteCount;

  if (missed > 0.3) {
    if (run.speed > 0.6) return { title: '아직 조금 빨라요', detail: '천천히 치면서 놓친 음부터 다시 찾아보세요.' };
    if (run.hasBoth && run.hands === 'both') return { title: '한 손부터 다시 쳐 보세요', detail: '연습 단계에서 「오른손 천천히」를 한 번 더 치고 오면 훨씬 쉬워져요.' };
    return { title: '음부터 다시 익혀 봐요', detail: '「음 익히기」 단계에서는 맞는 건반을 칠 때까지 악보가 기다려요.' };
  }
  if (score.drift <= -0.05) return { title: '뒤로 갈수록 빨라졌어요', detail: '익숙한 마디에서 서두르기 쉬워요. 메트로놈 소리를 듣고 나서 눌러 보세요.' };
  if (score.drift >= 0.05) return { title: '뒤로 갈수록 느려졌어요', detail: '치면서 눈은 한 음 앞을 보세요. 손이 다음 자리를 미리 찾아가요.' };
  if (score.meanDelta >= 0.06) return { title: '조금씩 늦게 들어갔어요', detail: '건반을 누르는 순간이 메트로놈과 겹치게, 손을 미리 올려 두세요.' };
  if (score.meanDelta <= -0.06) return { title: '조금씩 서둘렀어요', detail: '긴 음표를 끝까지 누르면 다음 음이 제자리를 찾아요.' };
  if (counts.wrong / noteCount > 0.1) return { title: '옆 건반을 자주 눌렀어요', detail: `악보의 손가락 번호대로 치고 있는지 확인해 보세요.${worstMeasure ? ` ${bar(worstMeasure)}부터 보면 좋아요.` : ''}` };
  if (score.total >= 95) return { title: '음도 박자도 정확했어요', detail: perfectDetail(run) };
  if (worstMeasure && worstMeasure.errors >= 1) {
    return { title: `${bar(worstMeasure)}에서 흔들렸어요`, detail: worstMeasure.measure === 0 ? '그 마디만 세 번 반복해 보세요.' : '그 마디와 바로 앞 마디를 묶어서 세 번만 반복해 보세요.' };
  }
  return { title: '안정적으로 쳤어요', detail: '한 번 더 치면 손이 더 편해져요.' };
}
