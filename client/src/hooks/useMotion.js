import { useEffect, useRef, useState } from 'react';

/** True when the player asked the system for less motion (NFR-16); JS animations then jump to the end. */
export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export const easeOutCubic = (k) => 1 - (1 - k) ** 3;

/**
 * Animates a number toward `value` over `ms` whenever it changes, and returns the
 * number to show now. The first value shows at once; reduced motion skips the tween.
 */
export function useTweenedNumber(value, ms = 600) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);

  useEffect(() => {
    const start = from.current;
    if (start === value || prefersReducedMotion()) {
      from.current = value;
      setShown(value);
      return undefined;
    }
    let raf = 0;
    const t0 = performance.now();
    const frame = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      const v = Math.round(start + (value - start) * easeOutCubic(k));
      from.current = v;
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);

  return shown;
}

/** Shakes `ref`'s element when a wrong answer arrives (Web Animations, so the form keeps its state). */
export function useWrongShake(ref, result) {
  const seen = useRef(result?.seq ?? 0);
  useEffect(() => {
    if (!result || result.seq <= seen.current) return;
    seen.current = result.seq;
    if (result.correct || prefersReducedMotion() || !ref.current?.animate) return;
    ref.current.animate(
      [{ transform: 'none' }, { transform: 'translateX(-10px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(3px)' }, { transform: 'none' }],
      { duration: 420, easing: 'ease-in-out' },
    );
  }, [ref, result]);
}
