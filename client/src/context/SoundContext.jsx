import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { playCue, unlockAudio } from '../audio/sounds';
import { setMusicEnabled, setMusicScene } from '../audio/music';
import { SoundContext } from './useSound';

const MUTE_KEY = 'duosync:muted';
const MUSIC_KEY = 'duosync:music';

function readFlag(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : value === '1';
  } catch {
    return fallback;
  }
}

function writeFlag(key, on) {
  try {
    localStorage.setItem(key, on ? '1' : '0');
  } catch {
    // Private mode: the choice lasts for this page only.
  }
}

// Controls that click softly when pressed (D110).
const TAPPABLE = '.btn, .game-tab';

/**
 * AUDIO-2 (D98): a mute flag remembered on the device, sound on until the player chooses.
 * Music (D110) has its own switch, off until the player turns it on, also remembered;
 * muting the sound silences it too.
 * Nothing plays before the first pointer or key press, which is when the audio is unlocked.
 */
export function SoundProvider({ children }) {
  const [muted, setMuted] = useState(() => readFlag(MUTE_KEY, false));
  const [musicOn, setMusicOn] = useState(() => readFlag(MUSIC_KEY, false));
  const mutedRef = useRef(muted);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    const unlock = () => unlockAudio();
    const tap = (event) => {
      if (!mutedRef.current && event.target instanceof Element && event.target.closest(TAPPABLE)) playCue('tap');
    };
    window.addEventListener('pointerdown', unlock, { capture: true, once: true });
    window.addEventListener('keydown', unlock, { capture: true, once: true });
    window.addEventListener('click', tap, { capture: true });
    return () => {
      window.removeEventListener('pointerdown', unlock, { capture: true });
      window.removeEventListener('keydown', unlock, { capture: true });
      window.removeEventListener('click', tap, { capture: true });
    };
  }, []);

  useEffect(() => {
    setMusicEnabled(!muted && musicOn);
  }, [muted, musicOn]);

  const toggleMuted = useCallback(() => {
    setMuted((was) => {
      writeFlag(MUTE_KEY, !was);
      return !was;
    });
  }, []);

  const toggleMusic = useCallback(() => {
    setMusicOn((was) => {
      writeFlag(MUSIC_KEY, !was);
      return !was;
    });
  }, []);

  // Stable identity, so effects that play cues don't restart when the mute changes.
  const play = useCallback((name, arg) => {
    if (!mutedRef.current) playCue(name, arg);
  }, []);

  const value = useMemo(() => ({
    muted, toggleMuted, musicOn, toggleMusic, play, setScene: setMusicScene,
  }), [muted, toggleMuted, musicOn, toggleMusic, play]);
  return <SoundContext.Provider value={value}>{children}</SoundContext.Provider>;
}

SoundProvider.propTypes = { children: PropTypes.node.isRequired };
