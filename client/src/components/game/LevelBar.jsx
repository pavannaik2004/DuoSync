import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { levelBarShape } from './gameShapes';
import { useTweenedNumber } from '../../hooks/useMotion';

const STATE_TEXT = { solved: 'Solved', current: 'Current level', locked: 'Locked' };

/** The running score: it counts to each new value, with a floating +N or −N chip (D111). */
function Score({ score }) {
  const shown = useTweenedNumber(score, 700);
  const [chip, setChip] = useState(null);
  const last = useRef(score);

  useEffect(() => {
    const delta = score - last.current;
    last.current = score;
    if (!delta) return undefined;
    setChip({ key: Date.now(), delta });
    const timer = setTimeout(() => setChip(null), 1400);
    return () => clearTimeout(timer);
  }, [score]);

  return (
    <p className="score">
      <span>Score</span>
      <strong aria-hidden="true">{shown}</strong>
      <strong className="visually-hidden">{score}</strong>
      {chip && (
        <span key={chip.key} className={`score-chip ${chip.delta > 0 ? 'is-up' : 'is-down'}`} aria-hidden="true">
          {chip.delta > 0 ? `+${chip.delta}` : `−${-chip.delta}`}
        </span>
      )}
    </p>
  );
}

Score.propTypes = { score: PropTypes.number.isRequired };

/** GAME-9: the 5 levels, each solved (with points), current or locked, plus the running score. */
export default function LevelBar({ levels, score }) {
  return (
    <div className="level-bar">
      <ol aria-label="Levels">
        {levels.map((l) => (
          <li key={l.order} className={`level level-${l.state}`} aria-current={l.state === 'current' ? 'step' : undefined}>
            <span className="level-mark" aria-hidden="true">
              {l.state === 'solved' && '✓'}
              {l.state === 'current' && l.order}
              {l.state === 'locked' && (
                <svg viewBox="0 0 16 16" width="14" height="14"><path d="M4 7V5a4 4 0 0 1 8 0v2h1v8H3V7zm2 0h4V5a2 2 0 0 0-4 0z" fill="currentColor" /></svg>
              )}
            </span>
            <span className="level-title">{l.title}</span>
            <span className="level-detail">
              <span className="visually-hidden">{STATE_TEXT[l.state]}. </span>
              {l.state === 'solved' && `+${l.points}`}
              {l.state === 'current' && l.wrongCount > 0 && `${l.wrongCount} wrong`}
            </span>
          </li>
        ))}
      </ol>
      <Score score={score} />
    </div>
  );
}

LevelBar.propTypes = {
  levels: PropTypes.arrayOf(levelBarShape).isRequired,
  score: PropTypes.number.isRequired,
};
