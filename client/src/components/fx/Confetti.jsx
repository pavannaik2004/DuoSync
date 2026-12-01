import { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { prefersReducedMotion } from '../../hooks/useMotion';

// Theme tokens, so the confetti takes each escape room's colours.
const COLOURS = ['var(--role-a)', 'var(--role-b)', 'var(--ok)', 'var(--text)', 'var(--danger)'];
const SHAPES = ['is-rect', 'is-rect', 'is-dot', 'is-strip'];

function pieces(count, spread) {
  return Array.from({ length: count }, (_, i) => ({
    id: i,
    shape: SHAPES[i % SHAPES.length],
    style: {
      '--x': `${(Math.random() - 0.5) * spread}vw`,
      '--y': `${-(20 + Math.random() * 45)}vh`,
      '--fall': `${55 + Math.random() * 50}vh`,
      '--spin': `${(Math.random() - 0.5) * 1440}deg`,
      '--delay': `${Math.random() * 180}ms`,
      '--dur': `${1700 + Math.random() * 1300}ms`,
      '--colour': COLOURS[i % COLOURS.length],
    },
  }));
}

/**
 * A one-shot burst of confetti from `origin` ('center' of the screen, or 'top').
 * Decorative only (aria-hidden), removed when it lands, and skipped for reduced motion.
 */
export default function Confetti({ count = 90, spread = 90, origin = 'center' }) {
  const [alive, setAlive] = useState(() => !prefersReducedMotion());
  const bits = useMemo(() => pieces(count, spread), [count, spread]);

  useEffect(() => {
    if (!alive) return undefined;
    const timer = setTimeout(() => setAlive(false), 3400);
    return () => clearTimeout(timer);
  }, [alive]);

  if (!alive) return null;
  return (
    <div className={`confetti confetti-${origin}`} aria-hidden="true">
      {bits.map((b) => <span key={b.id} className={`confetti-bit ${b.shape}`} style={b.style} />)}
    </div>
  );
}

Confetti.propTypes = {
  count: PropTypes.number,
  spread: PropTypes.number,
  origin: PropTypes.oneOf(['center', 'top']),
};

Confetti.defaultProps = { count: 90, spread: 90, origin: 'center' };
