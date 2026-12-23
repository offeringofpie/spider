import { useEffect, useState } from 'react';
import * as tts from '../lib/tts';

type Target = {
  block: Element;
  top: number;
  left: number;
};

export default function Listen() {
  const [target, setTarget] = useState<Target | null>(null);

  useEffect(() => {
    const content = document.getElementById('article-content');
    const frame = content?.parentElement;
    if (!content || !frame) {
      return;
    }

    const handlePointerOver = (e: PointerEvent) => {
      const block = tts.blockOf(e.target as Element);
      if (!block) {
        return;
      }
      const top =
        block.getBoundingClientRect().top - frame.getBoundingClientRect().top;
      setTarget({ block, top, left: content.offsetLeft });
    };
    const handlePointerLeave = () => setTarget(null);

    frame.addEventListener('pointerover', handlePointerOver);
    frame.addEventListener('pointerleave', handlePointerLeave);
    return () => {
      frame.removeEventListener('pointerover', handlePointerOver);
      frame.removeEventListener('pointerleave', handlePointerLeave);
    };
  }, []);

  if (!target) {
    return null;
  }

  return (
    <button
      onClick={() => tts.startAt(target.block)}
      aria-label="Listen from here"
      title="Listen from here"
      style={{ top: target.top, left: target.left }}
      className="listen absolute hidden h-9 w-10 -translate-x-full cursor-pointer items-center justify-center text-primary transition-colors duration-300 ease-in-out hover:text-secondary print:hidden lg:pointer-fine:flex"
    >
      <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24">
        <use href="#play" />
      </svg>
    </button>
  );
}
