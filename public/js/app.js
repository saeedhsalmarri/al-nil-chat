(() => {
  'use strict';

  const i18n = window.AlNilI18n;
  const sound = window.AlNilSound;
  const privacy = window.AlNilPrivacy;
  const media = window.AlNilMedia;

  // Connect using relative URL with polling-first transport for mobile previews & proxies
  const socket = typeof window.io === 'function'
    ? window.io({
        transports: ['polling', 'websocket'],
        upgrade: true,
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 1000,
        timeout: 10000
      })
    : null;

  // Ephemeral session state (never written to storage or database)
  const state = {
    roomId: null,
    hasPin: false,
    participantCount: 0,
    peerActivity: 'idle', // 'idle' | 'typing' | 'recording'
    myActivity: 'idle',
    typingStopTimer: null,
    peerActivityFallbackTimer: null,
    objectUrls: new Set(),
    activeAudioEl: null,
    activeAudioBtn: null,
    lightboxDataUrl: null,
    pendingRoomId: null,
    isRecording: false
  };

  // DOM References
  const landingView = document.getElementById('landingView');
  const chatView = document.getElementById('chatView');

  const tabCreateBtn = document.getElementById('tabCreateBtn');
  const tabJoinBtn = document.getElementById('tabJoinBtn');
  const createRoomForm = document.getElementById('createRoomForm');
  const joinRoomForm = document.getElementById('joinRoomForm');
  const createPinInput = document.getElementById('createPinInput');
  const createErrorMsg = document.getElementById('createErrorMsg');
  const createRoomSubmitBtn = document.getElementById('createRoomSubmitBtn');
  const createRoomBtnLabel = document.getElementById('createRoomBtnLabel');
  const joinCodeInput = document.getElementById('joinCodeInput');
  const joinPinInput = document.getElementById('joinPinInput');
  const joinRoomSubmitBtn = document.getElementById('joinRoomSubmitBtn');
  const joinErrorMsg = document.getElementById('joinErrorMsg');
  const pinModalSubmitBtn = document.getElementById('pinModalSubmitBtn');

  const headerRoomCode = document.getElementById('headerRoomCode');
  const headerPinIcon = document.getElementById('headerPinIcon');
  const roomCodeBadgeBtn = document.getElementById('roomCodeBadgeBtn');
  const peerStatusDot = document.getElementById('peerStatusDot');
  const peerStatusText = document.getElementById('peerStatusText');

  const startAudioCallBtn = document.getElementById('startAudioCallBtn');
  const startVideoCallBtn = document.getElementById('startVideoCallBtn');
  const shareLinkBtn = document.getElementById('shareLinkBtn');
  const soundToggleBtn = document.getElementById('soundToggleBtn');
  const clearChatBtn = document.getElementById('clearChatBtn');
  const leaveRoomBtn = document.getElementById('leaveRoomBtn');

  const mobileMoreBtn = document.getElementById('mobileMoreBtn');
  const mobileMoreMenu = document.getElementById('mobileMoreMenu');
  const mobileSoundBtn = document.getElementById('mobileSoundBtn');
  const mobileSoundLabel = document.getElementById('mobileSoundLabel');
  const mobileThemeBtn = document.getElementById('mobileThemeBtn');
  const mobileClearBtn = document.getElementById('mobileClearBtn');
  const mobileLeaveBtn = document.getElementById('mobileLeaveBtn');

  const inviteCard = document.getElementById('inviteCard');
  const inviteUrlText = document.getElementById('inviteUrlText');
  const invitePinNotice = document.getElementById('invitePinNotice');
  const copyInviteBtn = document.getElementById('copyInviteBtn');
  const nativeShareBtn = document.getElementById('nativeShareBtn');

  const messagesList = document.getElementById('messagesList');
  const activityBar = document.getElementById('activityBar');
  const activityAnimTyping = document.getElementById('activityAnimTyping');
  const activityAnimRecording = document.getElementById('activityAnimRecording');
  const activityText = document.getElementById('activityText');

  const composerNormalRow = document.getElementById('composerNormalRow');
  const composerRecordingRow = document.getElementById('composerRecordingRow');
  const imageFileInput = document.getElementById('imageFileInput');
  const attachImageBtn = document.getElementById('attachImageBtn');
  const messageInput = document.getElementById('messageInput');
  const recordVoiceBtn = document.getElementById('recordVoiceBtn');
  const sendMessageBtn = document.getElementById('sendMessageBtn');
  const cancelVoiceBtn = document.getElementById('cancelVoiceBtn');
  const sendVoiceBtn = document.getElementById('sendVoiceBtn');
  const recordingTimerEl = document.getElementById('recordingTimer');
  const recMeterBars = Array.from(document.querySelectorAll('#recMeterBars span'));

  // Modals
  const pinModal = document.getElementById('pinModal');
  const pinModalRoomCode = document.getElementById('pinModalRoomCode');
  const pinModalForm = document.getElementById('pinModalForm');
  const pinModalInput = document.getElementById('pinModalInput');
  const pinModalError = document.getElementById('pinModalError');
  const pinModalCancelBtn = document.getElementById('pinModalCancelBtn');

  const shareModal = document.getElementById('shareModal');
  const closeShareModalBtn = document.getElementById('closeShareModalBtn');
  const shareModalCode = document.getElementById('shareModalCode');
  const shareModalUrl = document.getElementById('shareModalUrl');
  const shareModalPinBadge = document.getElementById('shareModalPinBadge');
  const shareModalCopyBtn = document.getElementById('shareModalCopyBtn');
  const shareModalNativeBtn = document.getElementById('shareModalNativeBtn');

  const clearModal = document.getElementById('clearModal');
  const cancelClearBtn = document.getElementById('cancelClearBtn');
  const confirmClearBtn = document.getElementById('confirmClearBtn');

  const lightboxModal = document.getElementById('lightboxModal');
  const lightboxImage = document.getElementById('lightboxImage');
  const lightboxDownloadBtn = document.getElementById('lightboxDownloadBtn');
  const lightboxCloseBtn = document.getElementById('lightboxCloseBtn');

  const toastContainer = document.getElementById('toastContainer');

  /* =========================================================================
     THEME & LANGUAGE MANAGEMENT
     ========================================================================= */

  function initTheme() {
    let theme = 'light'; // Clean Light Mode default
    try {
      const saved = localStorage.getItem('alnil_theme');
      if (saved === 'dark' || saved === 'light') {
        theme = saved;
      }
    } catch {
      // ignore
    }
    applyTheme(theme);
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.getElementById('themeColorMeta');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#06101E' : '#0E3460');
    }
    try {
      localStorage.setItem('alnil_theme', theme);
    } catch {
      // ignore
    }
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    applyTheme(current === 'dark' ? 'light' : 'dark');
  }

  document.getElementById('landingThemeBtn').addEventListener('click', toggleTheme);
  document.getElementById('chatThemeBtn').addEventListener('click', toggleTheme);
  mobileThemeBtn.addEventListener('click', () => {
    toggleTheme();
    closeMobileMenu();
  });

  document.getElementById('landingLangBtn').addEventListener('click', () => i18n.toggleLang());
  document.getElementById('chatLangBtn').addEventListener('click', () => i18n.toggleLang());

  // Keep dynamic UI text synced whenever language switches
  i18n.onChange(() => {
    updatePeerStatusUI();
    updateSoundUI();
    renderActivityIndicator();
    if (webrtc && webrtc.inCall) {
      webrtc.updateControlStates();
    }
  });

  /* =========================================================================
     TOASTS & HELPERS
     ========================================================================= */

  function showToast(i18nKey) {
    const el = document.createElement('div');
    el.className = 'toast-item';
    el.textContent = i18n.t(i18nKey);
    toastContainer.appendChild(el);
    window.setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(6px)';
      el.style.transition = 'opacity 0.25s, transform 0.25s';
      window.setTimeout(() => el.remove(), 260);
    }, 2600);
  }

  function formatTime(ts) {
    const date = new Date(ts || Date.now());
    return date.toLocaleTimeString(i18n.getLang() === 'ar' ? 'ar-EG' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function buildRoomUrl(roomId) {
    return `${window.location.origin}/room/${encodeURIComponent(roomId)}`;
  }

  function mapServerError(code) {
    switch (code) {
      case 'ROOM_NOT_FOUND':
      case 'INVALID_ROOM':
        return 'errRoomNotFound';
      case 'ROOM_FULL':
        return 'errRoomFull';
      case 'INVALID_PIN':
        return 'errInvalidPin';
      case 'PIN_REQUIRED':
        return 'errPinRequired';
      case 'TOO_MANY_ATTEMPTS':
        return 'errTooManyAttempts';
      case 'SERVER_TIMEOUT':
        return 'errServerTimeout';
      case 'SOCKET_UNAVAILABLE':
        return 'errSocketUnavailable';
      default:
        return 'errGeneric';
    }
  }

  function showInlineError(el, errKey) {
    if (!el) return;
    el.setAttribute('data-i18n', errKey);
    el.textContent = i18n.t(errKey);
    el.classList.remove('hidden');
  }

  function hideInlineError(el) {
    if (!el) return;
    el.classList.add('hidden');
  }

  /**
   * Emits a Socket.io event with an acknowledgment and a strict 5-second timeout.
   * Connects automatically if disconnected and ensures callers never hang.
   */
  function emitWithTimeout(event, payload, timeoutMs = 5000) {
    return new Promise((resolve) => {
      if (!socket) {
        return resolve({ ok: false, error: 'SOCKET_UNAVAILABLE' });
      }

      let settled = false;
      let onConnect = null;

      const finish = (response) => {
        if (settled) return;
        settled = true;
        clearTimeout(timerId);
        if (onConnect) {
          socket.off('connect', onConnect);
          onConnect = null;
        }
        resolve(response);
      };

      const timerId = window.setTimeout(() => {
        finish({ ok: false, error: 'SERVER_TIMEOUT' });
      }, timeoutMs);

      const sendNow = () => {
        if (settled) return;
        socket.emit(event, payload, (res) => {
          finish(res || { ok: false, error: 'GENERIC' });
        });
      };

      if (socket.connected) {
        sendNow();
      } else {
        onConnect = () => sendNow();
        socket.once('connect', onConnect);
        socket.connect();
      }
    });
  }

  async function copyRoomLink() {
    if (!state.roomId) return;
    const url = buildRoomUrl(state.roomId);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const temp = document.createElement('textarea');
        temp.value = url;
        temp.style.position = 'fixed';
        temp.style.opacity = '0';
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        temp.remove();
      }
      showToast('toastLinkCopied');
    } catch {
      showToast('errGeneric');
    }
  }

  async function triggerNativeShare() {
    if (!state.roomId || !navigator.share) return;
    privacy.suppressNextBlur(6000);
    try {
      await navigator.share({
        title: i18n.t('appName'),
        text: i18n.t('shareInviteText'),
        url: buildRoomUrl(state.roomId)
      });
    } catch {
      // User dismissed share sheet
    }
  }

  function scrollToBottom() {
    requestAnimationFrame(() => {
      messagesList.scrollTop = messagesList.scrollHeight;
    });
  }

  function revokeTrackedMedia() {
    if (state.activeAudioEl) {
      state.activeAudioEl.pause();
      state.activeAudioEl = null;
      state.activeAudioBtn = null;
    }
    state.objectUrls.forEach((url) => URL.revokeObjectURL(url));
    state.objectUrls.clear();
  }

  /* =========================================================================
     SOUND UI
     ========================================================================= */

  function updateSoundUI() {
    const muted = sound.isMuted();
    soundToggleBtn.classList.toggle('active-muted', muted);
    soundToggleBtn.querySelector('.icon-sound-on').classList.toggle('hidden', muted);
    soundToggleBtn.querySelector('.icon-sound-off').classList.toggle('hidden', !muted);

    const tipKey = muted ? 'unmuteNotifications' : 'muteNotifications';
    soundToggleBtn.setAttribute('data-i18n-title', tipKey);
    soundToggleBtn.setAttribute('title', i18n.t(tipKey));
    soundToggleBtn.setAttribute('aria-label', i18n.t(tipKey));

    const labelKey = muted ? 'soundOff' : 'soundOn';
    mobileSoundLabel.setAttribute('data-i18n', labelKey);
    mobileSoundLabel.textContent = i18n.t(labelKey);
  }

  function handleToggleSound() {
    const nowMuted = sound.toggleMute();
    updateSoundUI();
    showToast(nowMuted ? 'toastSoundMuted' : 'toastSoundUnmuted');
    if (!nowMuted) {
      sound.playMessageChime();
    }
  }

  soundToggleBtn.addEventListener('click', handleToggleSound);
  mobileSoundBtn.addEventListener('click', () => {
    handleToggleSound();
    closeMobileMenu();
  });

  /* =========================================================================
     MOBILE OVERFLOW MENU
     ========================================================================= */

  function closeMobileMenu() {
    mobileMoreMenu.classList.add('hidden');
    mobileMoreBtn.setAttribute('aria-expanded', 'false');
  }

  mobileMoreBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const isHidden = mobileMoreMenu.classList.contains('hidden');
    mobileMoreMenu.classList.toggle('hidden', !isHidden);
    mobileMoreBtn.setAttribute('aria-expanded', String(isHidden));
  });

  document.addEventListener('click', (e) => {
    if (!mobileMoreMenu.classList.contains('hidden') && !mobileMoreMenu.contains(e.target)) {
      closeMobileMenu();
    }
  });

  /* =========================================================================
     PASSWORD VISIBILITY TOGGLES & LANDING TABS
     ========================================================================= */

  document.querySelectorAll('.toggle-password-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-target');
      const input = document.getElementById(targetId);
      if (!input) return;
      input.type = input.type === 'password' ? 'text' : 'password';
    });
  });

  function switchLandingTab(mode) {
    const isCreate = mode === 'create';
    tabCreateBtn.classList.toggle('active', isCreate);
    tabCreateBtn.setAttribute('aria-selected', String(isCreate));
    tabJoinBtn.classList.toggle('active', !isCreate);
    tabJoinBtn.setAttribute('aria-selected', String(!isCreate));
    createRoomForm.classList.toggle('hidden', !isCreate);
    joinRoomForm.classList.toggle('hidden', isCreate);
    hideInlineError(createErrorMsg);
    hideInlineError(joinErrorMsg);
  }

  tabCreateBtn.addEventListener('click', () => switchLandingTab('create'));
  tabJoinBtn.addEventListener('click', () => switchLandingTab('join'));

  /* =========================================================================
     ROOM ENTRY, EXIT & STATUS
     ========================================================================= */

  function updatePeerStatusUI() {
    const connected = state.participantCount >= 2;
    peerStatusDot.classList.toggle('connected', connected);
    peerStatusDot.classList.toggle('waiting', !connected);

    const statusKey = connected ? 'statusConnected' : 'statusWaiting';
    peerStatusText.setAttribute('data-i18n', statusKey);
    peerStatusText.textContent = i18n.t(statusKey);

    inviteCard.classList.toggle('hidden', connected);
  }

  function enterRoomSession({ roomId, hasPin, participantCount, isCreator }) {
    state.roomId = roomId;
    state.hasPin = Boolean(hasPin);
    state.participantCount = participantCount || 1;
    state.peerActivity = 'idle';

    // Update browser address bar cleanly without reload
    const targetPath = `/room/${encodeURIComponent(roomId)}`;
    if (window.location.pathname !== targetPath) {
      window.history.replaceState({}, '', targetPath);
    }

    i18n.setActiveRoom(roomId);
    headerRoomCode.textContent = roomId;
    headerPinIcon.classList.toggle('hidden', !state.hasPin);

    const url = buildRoomUrl(roomId);
    inviteUrlText.textContent = url;
    shareModalCode.textContent = roomId;
    shareModalUrl.textContent = url;
    invitePinNotice.classList.toggle('hidden', !state.hasPin);
    shareModalPinBadge.classList.toggle('hidden', !state.hasPin);

    const supportsShare = typeof navigator.share === 'function';
    nativeShareBtn.classList.toggle('hidden', !supportsShare);
    shareModalNativeBtn.classList.toggle('hidden', !supportsShare);

    // Clear previous session feed
    revokeTrackedMedia();
    messagesList.innerHTML = '';

    landingView.classList.add('hidden');
    pinModal.classList.add('hidden');
    chatView.classList.remove('hidden');

    updatePeerStatusUI();
    renderActivityIndicator();

    // Activate anti-screenshot Privacy Curtain & live moving watermarks
    privacy.enable(roomId, (reason) => {
      if (state.roomId && socket) {
        socket.emit('privacy:alert', { reason });
        if (reason === 'screenshot') {
          appendSystemNotice('sysPrivacyScreenshotSelf', true);
        }
      }
    });

    appendSystemNotice(isCreator ? 'sysRoomCreated' : 'sysRoomJoined', false);
  }

  function exitRoomSession() {
    if (voiceRecorder && state.isRecording) {
      cancelVoiceRecording();
    }
    if (webrtc) {
      webrtc.endCall(true);
    }
    sendActivityStatus('idle');
    if (socket) socket.emit('room:leave');

    privacy.disable();
    revokeTrackedMedia();
    messagesList.innerHTML = '';

    state.roomId = null;
    state.hasPin = false;
    state.participantCount = 0;
    state.peerActivity = 'idle';
    i18n.setActiveRoom(null);

    chatView.classList.add('hidden');
    shareModal.classList.add('hidden');
    clearModal.classList.add('hidden');
    lightboxModal.classList.add('hidden');
    landingView.classList.remove('hidden');

    if (window.location.pathname !== '/') {
      window.history.replaceState({}, '', '/');
    }
  }

  // Create Room Form (with 5-second timeout & guaranteed recovery)
  createRoomForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    sound.unlockAudio();
    const pin = createPinInput.value.trim();

    hideInlineError(createErrorMsg);
    createRoomSubmitBtn.disabled = true;
    if (createRoomBtnLabel) {
      createRoomBtnLabel.setAttribute('data-i18n', 'creatingRoom');
      createRoomBtnLabel.textContent = i18n.t('creatingRoom');
    }

    try {
      const res = await emitWithTimeout('room:create', { pin }, 5000);
      if (!res || !res.ok) {
        const errKey = mapServerError(res?.error);
        showInlineError(createErrorMsg, errKey);
        showToast(errKey);
        return;
      }
      createPinInput.value = '';
      enterRoomSession({
        roomId: res.roomId,
        hasPin: res.hasPin,
        participantCount: res.participantCount,
        isCreator: true
      });
    } catch {
      showInlineError(createErrorMsg, 'errGeneric');
      showToast('errGeneric');
    } finally {
      createRoomSubmitBtn.disabled = false;
      if (createRoomBtnLabel) {
        createRoomBtnLabel.setAttribute('data-i18n', 'createRoomBtn');
        createRoomBtnLabel.textContent = i18n.t('createRoomBtn');
      }
    }
  });

  // Join Room Form (with 5-second timeout & guaranteed recovery)
  joinRoomForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    sound.unlockAudio();
    const roomId = joinCodeInput.value.trim();
    const pin = joinPinInput.value.trim();
    if (!roomId) return;

    hideInlineError(joinErrorMsg);
    joinRoomSubmitBtn.disabled = true;

    try {
      const res = await emitWithTimeout('room:join', { roomId, pin }, 5000);
      if (!res || !res.ok) {
        const errKey = mapServerError(res?.error);
        showInlineError(joinErrorMsg, errKey);
        return;
      }
      joinCodeInput.value = '';
      joinPinInput.value = '';
      enterRoomSession({
        roomId: res.roomId,
        hasPin: res.hasPin,
        participantCount: res.participantCount,
        isCreator: false
      });
    } catch {
      showInlineError(joinErrorMsg, 'errGeneric');
    } finally {
      joinRoomSubmitBtn.disabled = false;
    }
  });

  // Direct Invite Link Handling (/room/:roomId or ?room=...)
  function detectInitialRoomFromUrl() {
    const pathMatch = window.location.pathname.match(/^\/room\/([A-Za-z0-9_-]+)/i);
    if (pathMatch) return decodeURIComponent(pathMatch[1]);
    const params = new URLSearchParams(window.location.search);
    return params.get('room') || '';
  }

  async function handleDirectRoomLink(rawRoomId) {
    if (!rawRoomId) return;
    const res = await emitWithTimeout('room:inspect', { roomId: rawRoomId }, 5000);
    if (!res || res.ok === false) {
      switchLandingTab('join');
      joinCodeInput.value = rawRoomId;
      showInlineError(joinErrorMsg, mapServerError(res?.error));
      return;
    }

    if (!res.exists) {
      switchLandingTab('join');
      joinCodeInput.value = rawRoomId;
      showInlineError(joinErrorMsg, 'errRoomNotFound');
      return;
    }

    if (res.isFull) {
      switchLandingTab('join');
      joinCodeInput.value = res.roomId;
      showInlineError(joinErrorMsg, 'errRoomFull');
      return;
    }

    if (res.hasPin) {
      state.pendingRoomId = res.roomId;
      pinModalRoomCode.textContent = res.roomId;
      pinModalInput.value = '';
      hideInlineError(pinModalError);
      pinModal.classList.remove('hidden');
      setTimeout(() => pinModalInput.focus(), 100);
      return;
    }

    // No PIN -> Join immediately without friction
    const joinRes = await emitWithTimeout('room:join', { roomId: res.roomId, pin: '' }, 5000);
    if (!joinRes || !joinRes.ok) {
      switchLandingTab('join');
      showInlineError(joinErrorMsg, mapServerError(joinRes?.error));
      return;
    }
    enterRoomSession({
      roomId: joinRes.roomId,
      hasPin: joinRes.hasPin,
      participantCount: joinRes.participantCount,
      isCreator: false
    });
  }

  pinModalForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    sound.unlockAudio();
    if (!state.pendingRoomId) return;
    const pin = pinModalInput.value.trim();
    hideInlineError(pinModalError);
    if (pinModalSubmitBtn) pinModalSubmitBtn.disabled = true;

    try {
      const res = await emitWithTimeout('room:join', { roomId: state.pendingRoomId, pin }, 5000);
      if (!res || !res.ok) {
        const errKey = mapServerError(res?.error);
        showInlineError(pinModalError, errKey);
        pinModalInput.select();
        return;
      }
      state.pendingRoomId = null;
      enterRoomSession({
        roomId: res.roomId,
        hasPin: res.hasPin,
        participantCount: res.participantCount,
        isCreator: false
      });
    } catch {
      showInlineError(pinModalError, 'errGeneric');
    } finally {
      if (pinModalSubmitBtn) pinModalSubmitBtn.disabled = false;
    }
  });

  pinModalCancelBtn.addEventListener('click', () => {
    state.pendingRoomId = null;
    pinModal.classList.add('hidden');
    window.history.replaceState({}, '', '/');
  });

  /* =========================================================================
     SHARE, CLEAR CHAT & LEAVE CONTROLS
     ========================================================================= */

  copyInviteBtn.addEventListener('click', copyRoomLink);
  shareModalCopyBtn.addEventListener('click', copyRoomLink);
  nativeShareBtn.addEventListener('click', triggerNativeShare);
  shareModalNativeBtn.addEventListener('click', triggerNativeShare);

  roomCodeBadgeBtn.addEventListener('click', () => {
    copyRoomLink();
  });

  shareLinkBtn.addEventListener('click', () => {
    shareModal.classList.remove('hidden');
  });

  closeShareModalBtn.addEventListener('click', () => {
    shareModal.classList.add('hidden');
  });

  shareModal.addEventListener('click', (e) => {
    if (e.target === shareModal) shareModal.classList.add('hidden');
  });

  clearChatBtn.addEventListener('click', () => clearModal.classList.remove('hidden'));
  mobileClearBtn.addEventListener('click', () => {
    closeMobileMenu();
    clearModal.classList.remove('hidden');
  });

  cancelClearBtn.addEventListener('click', () => clearModal.classList.add('hidden'));
  clearModal.addEventListener('click', (e) => {
    if (e.target === clearModal) clearModal.classList.add('hidden');
  });

  confirmClearBtn.addEventListener('click', () => {
    clearModal.classList.add('hidden');
    socket.emit('chat:clear', () => {
      revokeTrackedMedia();
      messagesList.innerHTML = '';
      appendSystemNotice('sysClearedByYou', false);
    });
  });

  leaveRoomBtn.addEventListener('click', exitRoomSession);
  mobileLeaveBtn.addEventListener('click', () => {
    closeMobileMenu();
    exitRoomSession();
  });

  /* =========================================================================
     EPHEMERAL CHAT RENDERING (SYSTEM, TEXT, WATERMARKED IMAGE, VOICE PLAYER)
     ========================================================================= */

  function appendSystemNotice(i18nKey, isPrivacyAlert = false) {
    const el = document.createElement('div');
    el.className = `system-notice${isPrivacyAlert ? ' privacy-alert' : ''}`;

    if (isPrivacyAlert) {
      el.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
          <line x1="12" y1="8" x2="12" y2="12"></line>
          <line x1="12" y1="16" x2="12.01" y2="16"></line>
        </svg>
      `;
    }

    const span = document.createElement('span');
    span.setAttribute('data-i18n', i18nKey);
    span.textContent = i18n.t(i18nKey);
    el.appendChild(span);

    messagesList.appendChild(el);
    scrollToBottom();
  }

  function appendTextMessage({ text, timestamp, direction }) {
    const row = document.createElement('div');
    row.className = `msg-row ${direction}`;

    const bubble = document.createElement('div');
    bubble.className = 'msg-bubble';

    const p = document.createElement('p');
    p.className = 'msg-text';
    p.textContent = text;

    const meta = document.createElement('div');
    meta.className = 'msg-meta';
    meta.textContent = formatTime(timestamp);

    bubble.appendChild(p);
    bubble.appendChild(meta);
    row.appendChild(bubble);
    messagesList.appendChild(row);
    scrollToBottom();
  }

  function appendImageMessage({ dataUrl, timestamp, direction }) {
    const row = document.createElement('div');
    row.className = `msg-row ${direction}`;

    const bubble = document.createElement('div');
    bubble.className = 'msg-bubble image-bubble';

    const wrap = document.createElement('div');
    wrap.className = 'msg-image-wrap';

    const img = document.createElement('img');
    img.src = dataUrl;
    img.alt = 'Shared ephemeral image';
    img.draggable = false;
    img.loading = 'lazy';

    // Moving semi-transparent watermark overlay on shared images
    const wmLayer = document.createElement('div');
    wmLayer.className = 'moving-watermark-layer';
    wmLayer.setAttribute('aria-hidden', 'true');
    const wmText = document.createElement('span');
    wmText.className = 'moving-watermark-text watermark-clock';
    wmText.textContent = privacy.formatWatermarkTime();
    wmLayer.appendChild(wmText);

    wrap.appendChild(img);
    wrap.appendChild(wmLayer);
    wrap.addEventListener('click', () => openLightbox(dataUrl));

    const meta = document.createElement('div');
    meta.className = 'msg-meta';
    meta.textContent = formatTime(timestamp);

    bubble.appendChild(wrap);
    bubble.appendChild(meta);
    row.appendChild(bubble);
    messagesList.appendChild(row);
    scrollToBottom();
  }

  function appendVoiceMessage({ audioData, mimeType, duration, waveform, timestamp, direction }) {
    const blobUrl = media.base64ToBlobUrl(audioData, mimeType);
    state.objectUrls.add(blobUrl);

    const bars = Array.isArray(waveform) && waveform.length > 0
      ? waveform
      : media.normalizeWaveform([], 24);

    const row = document.createElement('div');
    row.className = `msg-row ${direction}`;

    const bubble = document.createElement('div');
    bubble.className = 'msg-bubble voice-bubble';

    const player = document.createElement('div');
    player.className = 'voice-player';

    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'voice-play-btn';
    playBtn.setAttribute('aria-label', i18n.t('voiceMessageLabel'));

    const playSvg = '<svg viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>';
    const pauseSvg = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>';
    playBtn.innerHTML = playSvg;

    const trackCol = document.createElement('div');
    trackCol.className = 'voice-track-col';

    const waveEl = document.createElement('div');
    waveEl.className = 'voice-waveform';

    const barEls = bars.map((val) => {
      const bar = document.createElement('span');
      bar.className = 'voice-bar';
      bar.style.height = `${Math.max(18, Math.round(val * 100))}%`;
      waveEl.appendChild(bar);
      return bar;
    });

    const timeRow = document.createElement('div');
    timeRow.className = 'voice-time-row';
    const curTimeEl = document.createElement('span');
    curTimeEl.textContent = media.formatDuration(duration);
    const sentTimeEl = document.createElement('span');
    sentTimeEl.textContent = formatTime(timestamp);
    timeRow.appendChild(curTimeEl);
    timeRow.appendChild(sentTimeEl);

    trackCol.appendChild(waveEl);
    trackCol.appendChild(timeRow);
    player.appendChild(playBtn);
    player.appendChild(trackCol);
    bubble.appendChild(player);
    row.appendChild(bubble);
    messagesList.appendChild(row);
    scrollToBottom();

    // Audio playback controller (iOS Safari + Android Chrome compatible)
    const audio = new Audio(blobUrl);
    audio.preload = 'metadata';

    const updateProgressUI = () => {
      const total = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : duration || 1;
      const ratio = Math.min(1, audio.currentTime / total);
      const playedCount = Math.round(ratio * barEls.length);
      barEls.forEach((b, idx) => {
        b.classList.toggle('played', idx < playedCount);
      });
      curTimeEl.textContent = audio.paused && audio.currentTime === 0
        ? media.formatDuration(total)
        : media.formatDuration(audio.currentTime);
    };

    audio.addEventListener('timeupdate', updateProgressUI);
    audio.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0 && duration === 0) {
        curTimeEl.textContent = media.formatDuration(audio.duration);
      }
    });
    audio.addEventListener('ended', () => {
      playBtn.innerHTML = playSvg;
      barEls.forEach((b) => b.classList.remove('played'));
      const total = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : duration;
      curTimeEl.textContent = media.formatDuration(total);
      if (state.activeAudioEl === audio) {
        state.activeAudioEl = null;
        state.activeAudioBtn = null;
      }
    });

    playBtn.addEventListener('click', () => {
      if (audio.paused) {
        if (state.activeAudioEl && state.activeAudioEl !== audio) {
          state.activeAudioEl.pause();
          if (state.activeAudioBtn) state.activeAudioBtn.innerHTML = playSvg;
        }
        state.activeAudioEl = audio;
        state.activeAudioBtn = playBtn;
        playBtn.innerHTML = pauseSvg;
        audio.play().catch(() => {
          playBtn.innerHTML = playSvg;
        });
      } else {
        audio.pause();
        playBtn.innerHTML = playSvg;
      }
    });

    waveEl.addEventListener('click', (e) => {
      const rect = waveEl.getBoundingClientRect();
      const total = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : duration;
      if (!total) return;
      const isRtl = document.documentElement.dir === 'rtl';
      const ratio = isRtl
        ? Math.max(0, Math.min(1, (rect.right - e.clientX) / rect.width))
        : Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      audio.currentTime = ratio * total;
      updateProgressUI();
    });
  }

  /* =========================================================================
     FULL-SCREEN IMAGE LIGHTBOX & MANUAL DOWNLOAD
     ========================================================================= */

  function openLightbox(dataUrl) {
    state.lightboxDataUrl = dataUrl;
    lightboxImage.src = dataUrl;
    lightboxModal.classList.remove('hidden');
    privacy.updateAllWatermarks();
  }

  function closeLightbox() {
    lightboxModal.classList.add('hidden');
    lightboxImage.src = '';
    state.lightboxDataUrl = null;
  }

  lightboxCloseBtn.addEventListener('click', closeLightbox);
  lightboxModal.addEventListener('click', (e) => {
    if (e.target === lightboxModal || e.target.classList.contains('lightbox-stage')) {
      closeLightbox();
    }
  });

  lightboxDownloadBtn.addEventListener('click', () => {
    if (!state.lightboxDataUrl) return;
    const link = document.createElement('a');
    link.href = state.lightboxDataUrl;
    link.download = `al-nil-${Date.now()}.jpg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    showToast('toastImageDownloaded');
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!lightboxModal.classList.contains('hidden')) closeLightbox();
      if (!shareModal.classList.contains('hidden')) shareModal.classList.add('hidden');
      if (!clearModal.classList.contains('hidden')) clearModal.classList.add('hidden');
    }
  });

  /* =========================================================================
     LIVE ACTIVITY INDICATORS (Typing & Recording Voice)
     ========================================================================= */

  function sendActivityStatus(type) {
    if (!state.roomId) return;
    if (state.myActivity === type) return;
    state.myActivity = type;
    socket.emit('activity:status', { type });
  }

  function renderActivityIndicator() {
    if (state.peerActivity === 'typing') {
      activityBar.classList.remove('hidden');
      activityAnimTyping.classList.remove('hidden');
      activityAnimRecording.classList.add('hidden');
      activityText.textContent = i18n.t('activityTyping');
    } else if (state.peerActivity === 'recording') {
      activityBar.classList.remove('hidden');
      activityAnimTyping.classList.add('hidden');
      activityAnimRecording.classList.remove('hidden');
      activityText.textContent = i18n.t('activityRecording');
    } else {
      activityBar.classList.add('hidden');
    }
  }

  function setPeerActivity(type) {
    state.peerActivity = type;
    if (state.peerActivityFallbackTimer) {
      clearTimeout(state.peerActivityFallbackTimer);
      state.peerActivityFallbackTimer = null;
    }
    if (type === 'typing') {
      state.peerActivityFallbackTimer = window.setTimeout(() => {
        state.peerActivity = 'idle';
        renderActivityIndicator();
      }, 5000);
    }
    renderActivityIndicator();
  }

  /* =========================================================================
     COMPOSER: TEXT, COMPRESSED IMAGE & VOICE RECORDING
     ========================================================================= */

  function resizeTextarea() {
    messageInput.style.height = 'auto';
    messageInput.style.height = `${Math.min(132, messageInput.scrollHeight)}px`;
  }

  function handleSendText() {
    const text = messageInput.value.trim();
    if (!text || !state.roomId) return;

    if (state.typingStopTimer) {
      clearTimeout(state.typingStopTimer);
      state.typingStopTimer = null;
    }
    sendActivityStatus('idle');

    const msgId = `m_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const now = Date.now();

    appendTextMessage({ text, timestamp: now, direction: 'outgoing' });
    messageInput.value = '';
    resizeTextarea();

    socket.emit('chat:message', { id: msgId, text, timestamp: now });
  }

  messageInput.addEventListener('input', () => {
    resizeTextarea();
    const hasText = messageInput.value.trim().length > 0;
    if (hasText) {
      sendActivityStatus('typing');
      if (state.typingStopTimer) clearTimeout(state.typingStopTimer);
      state.typingStopTimer = window.setTimeout(() => {
        sendActivityStatus('idle');
      }, 2400);
    } else {
      if (state.typingStopTimer) clearTimeout(state.typingStopTimer);
      sendActivityStatus('idle');
    }
  });

  messageInput.addEventListener('blur', () => {
    if (state.myActivity === 'typing') {
      if (state.typingStopTimer) clearTimeout(state.typingStopTimer);
      sendActivityStatus('idle');
    }
  });

  messageInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendText();
    }
  });

  sendMessageBtn.addEventListener('click', handleSendText);

  // Image Attachment & Compression
  attachImageBtn.addEventListener('click', () => {
    privacy.suppressNextBlur(10000);
    imageFileInput.click();
  });

  imageFileInput.addEventListener('change', async () => {
    const file = imageFileInput.files && imageFileInput.files[0];
    imageFileInput.value = '';
    if (!file || !state.roomId) return;

    try {
      const compressed = await media.compressImage(file, 1600, 0.78);
      const now = Date.now();
      const id = `img_${now}_${Math.random().toString(36).slice(2, 7)}`;

      appendImageMessage({
        dataUrl: compressed.dataUrl,
        timestamp: now,
        direction: 'outgoing'
      });

      socket.emit('chat:image', {
        id,
        dataUrl: compressed.dataUrl,
        width: compressed.width,
        height: compressed.height,
        timestamp: now
      });
    } catch {
      showToast('toastImageError');
    }
  });

  // Voice Message Recording
  const voiceRecorder = new media.VoiceRecorder({
    onTick: (seconds) => {
      recordingTimerEl.textContent = media.formatDuration(seconds);
    },
    onAmplitude: (level) => {
      recMeterBars.forEach((bar, idx) => {
        const wave = Math.sin(Date.now() / 130 + idx * 0.7) * 0.35 + 0.65;
        const px = Math.max(5, Math.min(24, Math.round((level * 22 + 4) * wave)));
        bar.style.height = `${px}px`;
      });
    },
    onAutoStop: () => {
      finishVoiceRecording();
    }
  });

  async function startVoiceRecording() {
    if (!state.roomId || state.isRecording) return;
    sound.unlockAudio();

    try {
      await voiceRecorder.start();
      state.isRecording = true;
      recordingTimerEl.textContent = '00:00';
      composerNormalRow.classList.add('hidden');
      composerRecordingRow.classList.remove('hidden');
      sendActivityStatus('recording');
    } catch (err) {
      if (err && err.message === 'RECORDING_NOT_SUPPORTED') {
        showToast('toastRecordingNotSupported');
      } else {
        showToast('toastMicDenied');
      }
    }
  }

  async function cancelVoiceRecording() {
    if (!state.isRecording) return;
    state.isRecording = false;
    await voiceRecorder.stop(true);
    composerRecordingRow.classList.add('hidden');
    composerNormalRow.classList.remove('hidden');
    sendActivityStatus('idle');
  }

  async function finishVoiceRecording() {
    if (!state.isRecording) return;
    state.isRecording = false;
    const result = await voiceRecorder.stop(false);
    composerRecordingRow.classList.add('hidden');
    composerNormalRow.classList.remove('hidden');
    sendActivityStatus('idle');

    if (!result) {
      showToast('toastVoiceTooShort');
      return;
    }

    const now = Date.now();
    const id = `voc_${now}_${Math.random().toString(36).slice(2, 7)}`;

    appendVoiceMessage({
      audioData: result.audioData,
      mimeType: result.mimeType,
      duration: result.duration,
      waveform: result.waveform,
      timestamp: now,
      direction: 'outgoing'
    });

    socket.emit('chat:voice', {
      id,
      audioData: result.audioData,
      mimeType: result.mimeType,
      duration: result.duration,
      waveform: result.waveform,
      timestamp: now
    });
  }

  recordVoiceBtn.addEventListener('click', startVoiceRecording);
  cancelVoiceBtn.addEventListener('click', cancelVoiceRecording);
  sendVoiceBtn.addEventListener('click', finishVoiceRecording);

  /* =========================================================================
     WEBRTC PEER-TO-PEER CALLS
     ========================================================================= */

  const webrtc = socket
    ? new window.AlNilWebRTC({
        socket,
        onSystemNotice: (key) => appendSystemNotice(key, false),
        onToast: (key) => showToast(key)
      })
    : null;

  function initiateCall(type) {
    sound.unlockAudio();
    if (!webrtc) return;
    if (state.participantCount < 2) {
      showToast('sysCallUnavailable');
      return;
    }
    webrtc.startCall(type);
  }

  startAudioCallBtn.addEventListener('click', () => initiateCall('audio'));
  startVideoCallBtn.addEventListener('click', () => initiateCall('video'));

  /* =========================================================================
     SOCKET.IO REAL-TIME LISTENERS
     ========================================================================= */

  if (socket) {
    socket.on('room:peer-joined', ({ participantCount }) => {
      state.participantCount = participantCount || 2;
      updatePeerStatusUI();
      appendSystemNotice('sysPeerJoined', false);
      sound.playJoinChime();
    });

    socket.on('room:peer-left', ({ participantCount }) => {
      state.participantCount = participantCount || 1;
      setPeerActivity('idle');
      updatePeerStatusUI();
      appendSystemNotice('sysPeerLeft', false);
      if (webrtc && (webrtc.inCall || webrtc.incomingCallType)) {
        webrtc.hideIncomingBanner();
        webrtc.teardownCall();
        appendSystemNotice('sysCallEnded', false);
      }
    });

    socket.on('chat:message', (msg) => {
      setPeerActivity('idle');
      appendTextMessage({
        text: msg.text,
        timestamp: msg.timestamp,
        direction: 'incoming'
      });
      sound.playMessageChime();
    });

    socket.on('chat:image', (msg) => {
      setPeerActivity('idle');
      appendImageMessage({
        dataUrl: msg.dataUrl,
        timestamp: msg.timestamp,
        direction: 'incoming'
      });
      sound.playMessageChime();
    });

    socket.on('chat:voice', (msg) => {
      setPeerActivity('idle');
      appendVoiceMessage({
        audioData: msg.audioData,
        mimeType: msg.mimeType,
        duration: msg.duration,
        waveform: msg.waveform,
        timestamp: msg.timestamp,
        direction: 'incoming'
      });
      sound.playMessageChime();
    });

    socket.on('chat:clear', () => {
      revokeTrackedMedia();
      messagesList.innerHTML = '';
      appendSystemNotice('sysClearedByPartner', false);
    });

    socket.on('activity:status', ({ type }) => {
      setPeerActivity(type || 'idle');
    });

    socket.on('privacy:alert', ({ reason }) => {
      const key = reason === 'screenshot' ? 'sysPrivacyScreenshotPeer' : 'sysPrivacyBlurPeer';
      appendSystemNotice(key, true);
    });
  }

  // Mobile visualViewport keyboard adaptation
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', () => {
      if (!chatView.classList.contains('hidden')) {
        scrollToBottom();
      }
    });
  }

  /* =========================================================================
     BOOTSTRAP
     ========================================================================= */

  initTheme();
  i18n.applyTranslations();
  updateSoundUI();

  const initialRoom = detectInitialRoomFromUrl();
  if (initialRoom) {
    handleDirectRoomLink(initialRoom);
  }
})();
