import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import TimerDisplay from './TimerDisplay';
import ChatPanel from './ChatPanel';
import Confetti from '../fx/Confetti';
import { useSound } from '../../context/useSound';
import { easeOutCubic, prefersReducedMotion } from '../../hooks/useMotion';
import { messageShape, rankShape, resultShape, rolesShape } from './gameShapes';

const HEADLINES = {
  finished: 'Finished',
  timed_out: "Time's up",
  ended_early: 'Ended early',
};

const START_DELAY_MS = 900; // lets the finish jingle ring out first
const ROW_TWEEN_MS = 520;
const STAR_GAP_MS = 520;

/** Three star slots that light up one at a time (`shown` of them so far). */
function Stars({ count, shown, done }) {
  return (
    <p className="stars">
      <span className="star-row" aria-hidden="true">
        {[0, 1, 2].map((i) => {
          let state = 'is-waiting';
          if (i < shown) state = i < count ? 'is-earned' : 'is-empty';
          return (
            <span key={i} className={`star ${state}`}>
              {i < count ? '★' : '☆'}
              {state === 'is-earned' && <span className="star-burst" />}
            </span>
          );
        })}
      </span>
      <span className={done ? 'stars-text' : 'visually-hidden'}>{count} of 3 stars</span>
    </p>
  );
}

Stars.propTypes = { count: PropTypes.number.isRequired, shown: PropTypes.number.isRequired, done: PropTypes.bool.isRequired };

/** SCORE-2: the team's current place. Provisional until the challenge has closed (D74). */
function Rank({ rank }) {
  return (
    <p className="results-rank">
      Rank <strong>{rank.position}</strong> of {rank.outOf}
      {rank.provisional && <span className="form-note"> (provisional: other teams may still play)</span>}
    </p>
  );
}

Rank.propTypes = { rank: rankShape.isRequired };

function finalView(result) {
  return { rows: result.levels.length + 1, total: result.total, landed: true, stars: 3, done: true, bump: null };
}

const START = { rows: 0, total: 0, landed: false, stars: 0, done: false, bump: null };

/**
 * The results reveal (D111): each level row tallies into the total, which counts up
 * and lands; then the stars light one by one, and a good run throws confetti. Skip
 * jumps to the end; reduced motion starts there. Screen readers get the final figures
 * from the start, because the moving numbers are hidden from them.
 */
function useTally(result) {
  const { play } = useSound();
  const [skipped, setSkipped] = useState(false);
  const [view, setView] = useState(START);
  const instant = skipped || prefersReducedMotion();
  const playRef = useRef(play);

  useEffect(() => {
    playRef.current = play;
  }, [play]);

  useEffect(() => {
    if (instant) return undefined;
    let cancelled = false;
    let raf = 0;
    const timers = [];
    const sfx = (name, arg) => { if (!cancelled) playRef.current(name, arg); };
    const wait = (ms) => new Promise((resolve) => { timers.push(setTimeout(resolve, ms)); });
    const tween = (from, to, ms, onFrame) => new Promise((resolve) => {
      const t0 = performance.now();
      const frame = (now) => {
        if (cancelled) return;
        const k = Math.min(1, (now - t0) / ms);
        onFrame(Math.round(from + (to - from) * easeOutCubic(k)));
        if (k < 1) raf = requestAnimationFrame(frame);
        else resolve();
      };
      raf = requestAnimationFrame(frame);
    });

    async function run() {
      await wait(START_DELAY_MS);
      const steps = [...result.levels.map((l) => l.points), result.bonus];
      const peak = Math.max(1, result.total);
      let running = 0;
      for (let i = 0; i < steps.length; i += 1) {
        if (cancelled) return;
        const to = running + steps[i];
        setView((v) => ({ ...v, rows: i + 1, bump: steps[i] > 0 ? { key: i, value: steps[i] } : null }));
        if (steps[i] === 0) {
          sfx('starEmpty');
          await wait(280);
        } else {
          let lastTick = 0;
          await tween(running, to, ROW_TWEEN_MS, (value) => {
            setView((v) => ({ ...v, total: value }));
            const now = performance.now();
            if (now - lastTick > 55) {
              lastTick = now;
              sfx('tick', Math.min(1, value / peak));
            }
          });
        }
        running = to;
        await wait(110);
      }
      if (cancelled) return;
      setView((v) => ({ ...v, total: result.total, landed: true, bump: null }));
      sfx('lock');
      await wait(650);
      for (let s = 1; s <= 3; s += 1) {
        if (cancelled) return;
        setView((v) => ({ ...v, stars: s }));
        sfx(s <= result.stars ? 'star' : 'starEmpty', s - 1);
        await wait(s <= result.stars ? STAR_GAP_MS : 300);
      }
      if (cancelled) return;
      if (result.stars === 3) sfx('fanfare');
      setView((v) => ({ ...v, done: true }));
    }
    run();

    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
      cancelAnimationFrame(raf);
    };
  }, [result, instant]);

  return { view: instant ? finalView(result) : view, skip: () => setSkipped(true) };
}

/**
 * Results (SCORE-2) and the team's chat log (CHAT-4). Practice is never ranked (PRAC-3).
 * `actions` are the links under the table: a new practice room, or back to the challenge.
 */
export default function Results({
  result, theme, chat, actions,
}) {
  const { view, skip } = useTally(result);
  const headline = useRef(null);

  // The game screen is taller than the top of the results: bring the count-up into view,
  // and give focus to the headline (the Submit button that had it is gone).
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    headline.current?.focus({ preventScroll: true });
  }, []);

  const levelCount = result.levels.length;
  const rowClass = (i) => (i < view.rows ? 'tally-row is-in' : 'tally-row');

  return (
    <div className={`results results-${result.status}`}>
      {view.done && result.stars >= 2 && <Confetti count={result.stars === 3 ? 120 : 60} />}
      <header className="results-head">
        <p className="lobby-kicker">{theme.name}</p>
        <h1 ref={headline} tabIndex={-1}>{HEADLINES[result.status]}</h1>
        <p className="results-text">{result.text}</p>
        <p className="results-total">
          <span className={`total-figure${view.landed ? ' is-landed' : ''}`} aria-hidden="true">
            <strong>{view.total}</strong>
            {view.bump && <span key={view.bump.key} className="tally-bump">+{view.bump.value}</span>}
          </span>
          <strong className="visually-hidden">{result.total}</strong> points
        </p>
        <Stars count={result.stars} shown={view.stars} done={view.done} />
        {!view.done && (
          <button type="button" className="btn btn-ghost results-skip" onClick={skip}>Skip</button>
        )}
        <div className={`results-later${view.done ? ' is-shown' : ''}`}>
          {result.rank && <Rank rank={result.rank} />}
        </div>
      </header>

      <div className="table-scroll">
        <table className="results-table">
          <caption className="visually-hidden">Points per level</caption>
          <thead>
            <tr><th scope="col">Level</th><th scope="col">Solved</th><th scope="col">Wrong</th><th scope="col">Points</th></tr>
          </thead>
          <tbody>
            {result.levels.map((l, i) => (
              <tr key={l.order} className={`${rowClass(i)}${l.solved ? ' is-solved' : ' is-missed'}`}>
                <th scope="row">{l.order}. {l.title}</th>
                <td>{l.solved ? '✓ Yes' : '✗ No'}</td>
                <td>{l.wrongCount}</td>
                <td>{l.points}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><th scope="row" colSpan={3}>Level points</th><td>{result.levelPoints}</td></tr>
            <tr className={rowClass(levelCount)}><th scope="row" colSpan={3}>Time bonus</th><td>{result.bonus}</td></tr>
            <tr><th scope="row" colSpan={3}>Total</th><td><strong>{result.total}</strong></td></tr>
          </tfoot>
        </table>
      </div>

      <div className={`results-later${view.done ? ' is-shown' : ''}`}>
        <dl className="results-facts">
          <div><dt>Levels cleared</dt><dd>{result.levelsCleared} of 5</dd></div>
          <div><dt>Wrong answers</dt><dd>{result.wrongAnswers}</dd></div>
          <div><dt>Time used</dt><dd>{TimerDisplay.format(result.timeUsedMs)}</dd></div>
        </dl>

        {actions && <p className="actions">{actions}</p>}

        <section className="results-chat">
          <h2>Team chat</h2>
          <ChatPanel messages={chat} roles={theme.roles} />
        </section>
      </div>
    </div>
  );
}

Results.propTypes = {
  result: resultShape.isRequired,
  theme: PropTypes.shape({ name: PropTypes.string.isRequired, roles: rolesShape.isRequired }).isRequired,
  chat: PropTypes.arrayOf(messageShape).isRequired,
  actions: PropTypes.node,
};

Results.defaultProps = { actions: null };
