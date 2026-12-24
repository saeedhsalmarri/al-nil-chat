(() => {
  'use strict';

  let enabled = false;
  let roomCode = '';
  let onAlertCallback = null;
  let lastAlertSentAt = 0;
  let suppressUntil = 0;
  let lockedByScreenshot = false;
  let clockInterval = null;

  const curtainEl = document.getElementById('privacyCurtain');
  const curtainReasonEl = document.getElementById('curtainReasonText');
  const resumeBtn = document.getElementById('resumeCurtainBtn');

  function formatWatermarkTime() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    return `${roomCode || 'AL-NIL'} • ${hh}:${mm}:${ss}`;
  }

  function updateAllWatermarks() {
    const text = formatWatermarkTime();
    document.querySelectorAll('.watermark-clock').forEach((el) => {
      el.textContent = text;
    });
  }

  function startWatermarkClock() {
    if (clockInterval) clearInterval(clockInterval);
    updateAllWatermarks();
    clockInterval = window.setInterval(updateAllWatermarks, 1000);
  }

  function stopWatermarkClock() {
    if (clockInterval) {
      clearInterval(clockInterval);
      clockInterval = null;
    }
  }

  function showCurtain(reason) {
    if (!enabled) return;
    document.body.classList.add('privacy-blurred');
    if (curtainEl) {
      curtainEl.classList.remove('hidden');
    }
    if (curtainReasonEl && window.AlNilI18n) {
      const key = reason === 'screenshot' ? 'curtainScreenshot' : 'curtainSubtitle';
      curtainReasonEl.setAttribute('data-i18n', key);
      curtainReasonEl.textContent = window.AlNilI18n.t(key);
    }
  }

  function hideCurtain() {
    lockedByScreenshot = false;
    document.body.classList.remove('privacy-blurred');
    if (curtainEl) {
      curtainEl.classList.add('hidden');
    }
  }

  function emitPrivacyAlert(reason) {
    const now = Date.now();
    // Rate-limit routine focus/blur alerts while always reporting explicit screenshot shortcuts
    if (reason !== 'screenshot' && now - lastAlertSentAt < 6500) {
      return;
    }
    lastAlertSentAt = now;
    if (typeof onAlertCallback === 'function') {
      onAlertCallback(reason);
    }
  }

  function isSuppressed() {
    return Date.now() < suppressUntil;
  }

  // Allow temporary suppression when opening native file picker or Web Share sheet
  function suppressNextBlur(ms = 4000) {
    suppressUntil = Math.max(suppressUntil, Date.now() + ms);
  }

  // 1. Disable right-click context menu globally (except editable text fields)
  document.addEventListener('contextmenu', (e) => {
    const tag = (e.target?.tagName || '').toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    e.preventDefault();
  });

  // 2. Disable image and element drag-and-drop
  document.addEventListener('dragstart', (e) => {
    e.preventDefault();
  });

  // 3. Detect Screenshot / Screen-Capture / Print / Save shortcuts
  function handleShortcut(e) {
    if (!enabled) return;
    const key = (e.key || '').toLowerCase();
    const code = e.code || '';

    const isPrintScreen = key === 'printscreen' || code === 'PrintScreen';
    const isMacScreenshot = e.metaKey && e.shiftKey && ['3', '4', '5', '6'].includes(key);
    const isWinSnip = e.metaKey && e.shiftKey && key === 's';
    const isPrintOrSave = (e.ctrlKey || e.metaKey) && (key === 'p' || key === 's');

    if (isPrintScreen || isMacScreenshot || isWinSnip || isPrintOrSave) {
      e.preventDefault();
      e.stopPropagation();
      lockedByScreenshot = true;
      showCurtain('screenshot');
      emitPrivacyAlert('screenshot');
      // Attempt to clear clipboard text if PrintScreen triggered
      if (isPrintScreen && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText('').catch(() => {});
      }
    }
  }

  window.addEventListener('keydown', handleShortcut, true);
  window.addEventListener('keyup', (e) => {
    if (!enabled) return;
    if (e.key === 'PrintScreen' || e.code === 'PrintScreen') {
      lockedByScreenshot = true;
      showCurtain('screenshot');
      emitPrivacyAlert('screenshot');
    }
  }, true);

  // 4. Instant Privacy Curtain on tab switch (visibilitychange)
  document.addEventListener('visibilitychange', () => {
    if (!enabled) return;
    if (document.hidden) {
      if (isSuppressed()) return;
      showCurtain('tab_switch');
      emitPrivacyAlert('tab_switch');
    } else if (!lockedByScreenshot) {
      hideCurtain();
    }
  });

  // 5. Instant Privacy Curtain on window blur
  window.addEventListener('blur', () => {
    if (!enabled || isSuppressed()) return;
    showCurtain('blur');
    emitPrivacyAlert('blur');
  });

  window.addEventListener('focus', () => {
    if (!enabled) return;
    if (!lockedByScreenshot && !document.hidden) {
      hideCurtain();
    }
  });

  if (resumeBtn) {
    resumeBtn.addEventListener('click', () => {
      hideCurtain();
    });
  }

  if (curtainEl) {
    curtainEl.addEventListener('click', (e) => {
      if (e.target === curtainEl) {
        hideCurtain();
      }
    });
  }

  function enable(activeCode, alertHandler) {
    enabled = true;
    roomCode = activeCode || '';
    onAlertCallback = alertHandler;
    lockedByScreenshot = false;
    hideCurtain();
    startWatermarkClock();
  }

  function disable() {
    enabled = false;
    roomCode = '';
    onAlertCallback = null;
    hideCurtain();
    stopWatermarkClock();
  }

  window.AlNilPrivacy = {
    enable,
    disable,
    suppressNextBlur,
    updateAllWatermarks,
    formatWatermarkTime
  };
})();
