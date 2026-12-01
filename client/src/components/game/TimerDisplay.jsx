import { Component } from 'react';
import PropTypes from 'prop-types';

/**
 * The attempt timer, as a class component (§10.1 Unit II). It only displays the
 * server's remaining time (TIME-1); it never counts down on its own. Each theme draws
 * `.timer-gauge` from `--time-left`, the share of the timer still left (UI-2, D102);
 * the digits always stay as text.
 */
export default class TimerDisplay extends Component {
  static format(ms) {
    const total = Math.max(0, Math.ceil(ms / 1000));
    const minutes = Math.floor(total / 60);
    const seconds = String(total % 60).padStart(2, '0');
    return `${minutes}:${seconds}`;
  }

  render() {
    const { remainingMs, totalMs, paused } = this.props;
    const low = remainingMs !== null && remainingMs <= 60000;
    const critical = !paused && remainingMs !== null && remainingMs > 0 && remainingMs <= 10000;
    const text = remainingMs === null ? '--:--' : TimerDisplay.format(remainingMs);
    const label = paused ? 'Paused' : 'Time left';
    const left = remainingMs === null || !totalMs ? 1 : Math.min(1, Math.max(0, remainingMs / totalMs));
    return (
      <div
        className={`timer${low ? ' timer-low' : ''}${critical ? ' timer-critical' : ''}${paused ? ' timer-paused' : ''}`}
        role="timer"
        aria-live="off"
        aria-label={`${label} ${text}`}
        style={{ '--time-left': left.toFixed(3) }}
      >
        <span className="timer-gauge" aria-hidden="true" />
        <span className="timer-label">{label}</span>
        <span className="timer-value">{text}</span>
      </div>
    );
  }
}

TimerDisplay.propTypes = { remainingMs: PropTypes.number, totalMs: PropTypes.number, paused: PropTypes.bool };
TimerDisplay.defaultProps = { remainingMs: null, totalMs: null, paused: false };
