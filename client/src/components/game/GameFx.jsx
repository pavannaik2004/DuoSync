import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import Confetti from '../fx/Confetti';
import { prefersReducedMotion } from '../../hooks/useMotion';

const BANNER_MS = 2000;
const PULSE_MS = 900;

/**
 * A banner that sweeps across the screen when a level opens (D111). Decorative: the
 * clue heading already says which level it is, so it is hidden from screen readers.
 */
export function LevelBanner({ order, title }) {
  const [doneOrder, setDoneOrder] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => setDoneOrder(order), BANNER_MS);
    return () => clearTimeout(timer);
  }, [order]);

  if (doneOrder === order || prefersReducedMotion()) return null;
  return (
    <div className="level-banner" aria-hidden="true" key={order}>
      <div className="level-banner-band">
        <span className="level-banner-kicker">{order === 5 ? 'Final level' : `Level ${order} of 5`}</span>
        <span className="level-banner-title">{title}</span>
      </div>
    </div>
  );
}

LevelBanner.propTypes = { order: PropTypes.number.isRequired, title: PropTypes.string.isRequired };

/**
 * The whole screen answers an answer (D111): a green glow and a small burst for a
 * correct one, a red edge for a wrong one. `result` is the attempt's lastResult.
 */
export function AnswerPulse({ result = null }) {
  const [pulse, setPulse] = useState(null);
  const seen = useRef(result?.seq ?? 0);

  useEffect(() => {
    if (!result || result.seq <= seen.current) return undefined;
    seen.current = result.seq;
    setPulse({ seq: result.seq, correct: result.correct });
    const timer = setTimeout(() => setPulse(null), PULSE_MS + 1500);
    return () => clearTimeout(timer);
  }, [result]);

  if (!pulse) return null;
  return (
    <>
      <div key={pulse.seq} className={`screen-pulse ${pulse.correct ? 'is-correct' : 'is-wrong'}`} aria-hidden="true" />
      {pulse.correct && <Confetti key={`c${pulse.seq}`} count={36} spread={50} origin="top" />}
    </>
  );
}

AnswerPulse.propTypes = {
  result: PropTypes.shape({ seq: PropTypes.number.isRequired, correct: PropTypes.bool.isRequired }),
};

AnswerPulse.defaultProps = { result: null };
