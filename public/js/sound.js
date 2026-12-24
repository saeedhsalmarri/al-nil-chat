(() => {
  'use strict';

  let audioCtx = null;
  let muted = false;
  let ringInterval = null;

  try {
    muted = localStorage.getItem('alnil_sound_muted') === 'true';
  } catch {
    muted = false;
  }

  function getContext() {
    if (!audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      audioCtx = new AudioCtx();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  // Unlock Web Audio on first user interaction (required on iOS Safari & Chrome)
  function unlockAudio() {
    const ctx = getContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  ['pointerdown', 'keydown', 'touchstart'].forEach((evt) => {
    window.addEventListener(evt, unlockAudio, { passive: true, once: false });
  });

  function playTone(ctx, freq, startOffset, duration, peakGain, type = 'sine') {
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /**
   * Subtle, luxury glass-harp notification chime for incoming text, images, or voice notes.
   */
  function playMessageChime() {
    if (muted) return;
    const ctx = getContext();
    if (!ctx) return;

    try {
      // Refined two-note harmonic interval (E5 -> B5) with warm overtone
      playTone(ctx, 659.25, 0, 0.28, 0.09, 'sine');
      playTone(ctx, 1318.5, 0, 0.16, 0.022, 'triangle');
      playTone(ctx, 987.77, 0.085, 0.36, 0.085, 'sine');
    } catch {
      // Audio playback blocked before interaction
    }
  }

  /**
   * Gentle soft chime when partner joins the room.
   */
  function playJoinChime() {
    if (muted) return;
    const ctx = getContext();
    if (!ctx) return;

    try {
      playTone(ctx, 523.25, 0, 0.24, 0.07, 'sine');
      playTone(ctx, 659.25, 0.09, 0.26, 0.07, 'sine');
      playTone(ctx, 783.99, 0.18, 0.38, 0.075, 'sine');
    } catch {
      // ignore
    }
  }

  /**
   * Subtle acoustic alert for incoming WebRTC calls.
   */
  function startIncomingRing() {
    stopIncomingRing();
    const triggerPulse = () => {
      if (muted) return;
      const ctx = getContext();
      if (!ctx) return;
      try {
        playTone(ctx, 587.33, 0, 0.32, 0.085, 'sine');
        playTone(ctx, 880.0, 0.14, 0.42, 0.08, 'sine');
        playTone(ctx, 1174.66, 0.28, 0.48, 0.045, 'triangle');
      } catch {
        // ignore
      }
    };
    triggerPulse();
    ringInterval = window.setInterval(triggerPulse, 2400);
  }

  function stopIncomingRing() {
    if (ringInterval) {
      clearInterval(ringInterval);
      ringInterval = null;
    }
  }

  function isMuted() {
    return muted;
  }

  function setMuted(next) {
    muted = Boolean(next);
    if (muted) stopIncomingRing();
    try {
      localStorage.setItem('alnil_sound_muted', String(muted));
    } catch {
      // ignore
    }
    return muted;
  }

  function toggleMute() {
    return setMuted(!muted);
  }

  window.AlNilSound = {
    playMessageChime,
    playJoinChime,
    startIncomingRing,
    stopIncomingRing,
    isMuted,
    setMuted,
    toggleMute,
    unlockAudio
  };
})();
