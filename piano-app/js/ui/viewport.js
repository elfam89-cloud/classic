// 화면 크기를 알려 준다. 기기를 돌리거나 창 크기를 바꾸면 다시 그린다.

import { useState, useEffect } from '../lib.js';

const read = () => ({ w: window.innerWidth, h: window.innerHeight });

export function useViewport() {
  const [size, setSize] = useState(read);
  useEffect(() => {
    const update = () => setSize(read());
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);
  return size;
}
