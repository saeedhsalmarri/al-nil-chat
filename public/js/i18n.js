(() => {
  'use strict';

  const TRANSLATIONS = {
    en: {
      appName: 'Al-Nil',
      pageTitle: 'Al-Nil — Private 1-on-1 Sanctuary',
      pageTitleInRoom: 'Al-Nil · {room}',
      langSwitchLabel: 'العربية',
      toggleTheme: 'Switch Theme',
      landingSubtitle: 'Private, ephemeral 1-on-1 conversations with zero trace.',
      tabCreate: 'Create Room',
      tabJoin: 'Join Room',
      optionalPinLabel: 'Optional Room PIN / Password',
      optionalPinPlaceholder: 'Leave blank for instant access',
      optionalPinHint: 'No account required. Share your unique link for instant 1-on-1 access.',
      createRoomBtn: 'Create Private Room',
      creatingRoom: 'Creating room…',
      roomCodeLabel: 'Room Link or Code',
      roomCodePlaceholder: 'Paste room link or NIL-XXXX-XXXX',
      joinPinLabel: 'PIN / Password (if protected)',
      joinPinPlaceholder: 'Enter PIN if required',
      joinRoomBtn: 'Enter Private Room',
      joiningRoom: 'Joining…',
      hallmarkEphemeral: 'Zero Storage',
      hallmarkOneOnOne: 'Strict 1-on-1',
      hallmarkWebRTC: 'P2P Calls',

      // Header & Status
      statusWaiting: 'Waiting for partner…',
      statusConnected: 'Partner connected · Ephemeral',
      statusReconnecting: 'Reconnecting…',
      copyLinkTooltip: 'Copy room invite link',
      startAudioCall: 'Start Audio Call',
      startVideoCall: 'Start Video Call',
      shareRoom: 'Share Room Link',
      muteNotifications: 'Mute notification sounds',
      unmuteNotifications: 'Unmute notification sounds',
      soundOn: 'Sound: On',
      soundOff: 'Sound: Muted',
      clearChat: 'Clear Chat',
      leaveRoom: 'Leave Room',

      // Invite Card & Share Modal
      inviteCardTitle: 'Private Room Ready',
      inviteCardDesc: 'Share this unique link with one person to connect immediately. Nothing is ever saved.',
      copyLink: 'Copy Link',
      copied: 'Copied!',
      share: 'Share',
      pinProtectedNotice: 'Protected by PIN — share the PIN separately.',
      shareModalTitle: 'Share Private Room',
      shareModalDesc: 'Send this private invite link to one person. They can join immediately without an account.',
      roomCodeOnly: 'Room Code',
      shareInviteText: 'Join my private room on Al-Nil',

      // Composer & Media
      messagePlaceholder: 'Write an ephemeral message...',
      sendImage: 'Send Image',
      recordVoice: 'Record Voice Message',
      cancelRecording: 'Cancel recording',
      sendVoice: 'Send Voice Message',
      send: 'Send',
      saveDownload: 'Save / Download',
      voiceMessageLabel: 'Voice message',

      // Live Activity Indicators
      activityTyping: 'Typing...',
      activityRecording: 'Recording voice message...',

      // Modals
      pinModalTitle: 'Room Protected',
      pinModalDesc: 'Enter the room PIN to join',
      enterPinPlaceholder: 'Enter PIN / Password',
      cancel: 'Cancel',
      unlockRoom: 'Unlock Room',
      clearModalTitle: 'Clear Conversation?',
      clearModalDesc: 'This immediately erases all messages, images, and voice notes for both participants.',
      clearForBoth: 'Clear for Both',

      // Calls
      incomingVideoCall: 'Incoming Video Call',
      incomingAudioCall: 'Incoming Audio Call',
      incomingCallSub: 'Private peer-to-peer connection',
      acceptCall: 'Accept Call',
      declineCall: 'Decline Call',
      videoCall: 'Video Call',
      audioCall: 'Audio Call',
      callCalling: 'Calling partner…',
      callConnecting: 'Connecting…',
      callConnected: 'Connected',
      partnerMuted: 'Partner muted',
      muteMic: 'Mute / Unmute Microphone',
      toggleCamera: 'Toggle Camera',
      switchCamera: 'Switch Front / Back Camera',
      endCall: 'End Call',
      ctrlMute: 'Mute',
      ctrlUnmute: 'Unmute',
      ctrlCamera: 'Camera',
      ctrlFlip: 'Flip',
      ctrlEnd: 'End',

      // Privacy Curtain
      curtainTitle: 'Privacy Shield Active',
      curtainSubtitle: 'Content is hidden while the window is unfocused or protected.',
      curtainScreenshot: 'A screenshot or capture shortcut was detected. Your partner has been notified.',
      curtainResume: 'Tap to Return',

      // System Alerts & Notices
      sysRoomCreated: 'Private ephemeral room created. Messages vanish on refresh or exit.',
      sysRoomJoined: 'Connected to private ephemeral session. Nothing is saved.',
      sysPeerJoined: 'Partner joined the room.',
      sysPeerLeft: 'Partner left the room.',
      sysClearedByYou: 'You cleared the conversation for both participants.',
      sysClearedByPartner: 'Partner cleared the conversation for both participants.',
      sysPrivacyScreenshotSelf: 'Privacy Shield activated (capture shortcut detected). Partner was notified.',
      sysPrivacyScreenshotPeer: 'Privacy Alert: Partner may have attempted a screenshot.',
      sysPrivacyBlurPeer: 'Privacy Alert: Partner switched tabs or minimized the window.',
      sysCallStarted: 'Call started.',
      sysCallEnded: 'Call ended.',
      sysCallDeclined: 'Call was declined.',
      sysCallUnavailable: 'Wait for your partner to join before starting a call.',

      // Toasts & Errors
      toastLinkCopied: 'Invite link copied to clipboard',
      toastSoundMuted: 'Notification sounds muted',
      toastSoundUnmuted: 'Notification sounds enabled',
      toastImageDownloaded: 'Image saved',
      toastImageError: 'Could not process image. Please try another file.',
      toastMicDenied: 'Microphone permission is required to record voice messages.',
      toastMediaDenied: 'Camera or microphone permission was denied.',
      toastSwitchCamFailed: 'Could not switch camera on this device.',
      toastVoiceTooShort: 'Voice message is too short.',
      toastRecordingNotSupported: 'Voice recording is not supported in this browser.',
      errRoomNotFound: 'Room not found or has already expired.',
      errRoomFull: 'This room is full (strictly limited to 2 participants).',
      errInvalidPin: 'Incorrect PIN. Please try again.',
      errPinRequired: 'This room requires a PIN.',
      errTooManyAttempts: 'Too many incorrect PIN attempts. Please wait a moment.',
      errServerTimeout: 'Server did not respond within 5 seconds. Please check your connection and try again.',
      errSocketUnavailable: 'Unable to reach the real-time server. Please refresh and try again.',
      errGeneric: 'Connection error. Please try again.'
    },

    ar: {
      appName: 'النيل',
      pageTitle: 'النيل — مساحة تواصل خاصة',
      pageTitleInRoom: 'النيل · {room}',
      langSwitchLabel: 'EN',
      toggleTheme: 'تبديل المظهر',
      landingSubtitle: 'محادثات ثنائية خاصة ومؤقتة بالكامل دون أي أثر.',
      tabCreate: 'إنشاء غرفة',
      tabJoin: 'انضمام لغرفة',
      optionalPinLabel: 'رمز PIN / كلمة مرور اختيارية',
      optionalPinPlaceholder: 'اتركه فارغاً للدخول الفوري',
      optionalPinHint: 'دون إنشاء حساب. شارك الرابط الفريد للتواصل الفوري بين شخصين فقط.',
      createRoomBtn: 'إنشاء غرفة خاصة',
      creatingRoom: 'جاري إنشاء الغرفة…',
      roomCodeLabel: 'رابط أو رمز الغرفة',
      roomCodePlaceholder: 'الصق رابط الغرفة أو NIL-XXXX-XXXX',
      joinPinLabel: 'رمز PIN / كلمة المرور (إن وجدت)',
      joinPinPlaceholder: 'أدخل الرمز إذا كانت الغرفة محمية',
      joinRoomBtn: 'دخول الغرفة الخاصة',
      joiningRoom: 'جاري الانضمام…',
      hallmarkEphemeral: 'دون حفظ',
      hallmarkOneOnOne: 'شخصان فقط',
      hallmarkWebRTC: 'مكالمات مباشرة',

      // Header & Status
      statusWaiting: 'بانتظار الطرف الآخر…',
      statusConnected: 'الطرف الآخر متصل · جلسة مؤقتة',
      statusReconnecting: 'جاري إعادة الاتصال…',
      copyLinkTooltip: 'نسخ رابط الدعوة',
      startAudioCall: 'بدء مكالمة صوتية',
      startVideoCall: 'بدء مكالمة فيديو',
      shareRoom: 'مشاركة رابط الغرفة',
      muteNotifications: 'كتم أصوات الإشعارات',
      unmuteNotifications: 'تفعيل أصوات الإشعارات',
      soundOn: 'الصوت: مفعّل',
      soundOff: 'الصوت: مكتوم',
      clearChat: 'مسح المحادثة',
      leaveRoom: 'مغادرة الغرفة',

      // Invite Card & Share Modal
      inviteCardTitle: 'الغرفة الخاصة جاهزة',
      inviteCardDesc: 'شارك هذا الرابط الفريد مع شخص واحد للانضمام فوراً. لا يتم حفظ أي شيء إطلاقاً.',
      copyLink: 'نسخ الرابط',
      copied: 'تم النسخ!',
      share: 'مشاركة',
      pinProtectedNotice: 'محمية برمز PIN — شارك الرمز بشكل منفصل.',
      shareModalTitle: 'مشاركة الغرفة الخاصة',
      shareModalDesc: 'أرسل رابط الدعوة الخاص لشخص واحد للانضمام فوراً دون الحاجة لحساب.',
      roomCodeOnly: 'رمز الغرفة',
      shareInviteText: 'انضم إلى غرفتي الخاصة على تطبيق النيل',

      // Composer & Media
      messagePlaceholder: 'اكتب رسالة مؤقتة...',
      sendImage: 'إرسال صورة',
      recordVoice: 'تسجيل رسالة صوتية',
      cancelRecording: 'إلغاء التسجيل',
      sendVoice: 'إرسال الرسالة الصوتية',
      send: 'إرسال',
      saveDownload: 'حفظ / تنزيل',
      voiceMessageLabel: 'رسالة صوتية',

      // Live Activity Indicators
      activityTyping: 'يكتب الآن...',
      activityRecording: 'يسجل رسالة صوتية...',

      // Modals
      pinModalTitle: 'الغرفة محمية',
      pinModalDesc: 'أدخل رمز PIN للانضمام إلى الغرفة',
      enterPinPlaceholder: 'أدخل رمز PIN / كلمة المرور',
      cancel: 'إلغاء',
      unlockRoom: 'فتح الغرفة',
      clearModalTitle: 'مسح المحادثة؟',
      clearModalDesc: 'سيؤدي هذا إلى مسح جميع الرسائل والصور والرسائل الصوتية فوراً لدى الطرفين.',
      clearForBoth: 'مسح لدى الطرفين',

      // Calls
      incomingVideoCall: 'مكالمة فيديو واردة',
      incomingAudioCall: 'مكالمة صوتية واردة',
      incomingCallSub: 'اتصال مباشر وخاص بين الطرفين',
      acceptCall: 'قبول المكالمة',
      declineCall: 'رفض المكالمة',
      videoCall: 'مكالمة فيديو',
      audioCall: 'مكالمة صوتية',
      callCalling: 'جاري الاتصال بالطرف الآخر…',
      callConnecting: 'جاري الاتصال…',
      callConnected: 'متصل',
      partnerMuted: 'الطرف الآخر صامت',
      muteMic: 'كتم / فتح الميكروفون',
      toggleCamera: 'تشغيل / إيقاف الكاميرا',
      switchCamera: 'تبديل الكاميرا الأمامية / الخلفية',
      endCall: 'إنهاء المكالمة',
      ctrlMute: 'كتم',
      ctrlUnmute: 'إلغاء الكتم',
      ctrlCamera: 'الكاميرا',
      ctrlFlip: 'تبديل',
      ctrlEnd: 'إنهاء',

      // Privacy Curtain
      curtainTitle: 'درع الخصوصية مفعّل',
      curtainSubtitle: 'تم إخفاء المحتوى تلقائياً لحماية خصوصيتك.',
      curtainScreenshot: 'تم رصد محاولة التقاط شاشة أو اختصار تصوير. تم إشعار الطرف الآخر.',
      curtainResume: 'اضغط للعودة',

      // System Alerts & Notices
      sysRoomCreated: 'تم إنشاء غرفة خاصة ومؤقتة. تختفي جميع الرسائل عند التحديث أو الإغلاق.',
      sysRoomJoined: 'تم الاتصال بالجلسة الخاصة المؤقتة. لا يتم حفظ أي بيانات.',
      sysPeerJoined: 'انضم الطرف الآخر إلى الغرفة.',
      sysPeerLeft: 'غادر الطرف الآخر الغرفة.',
      sysClearedByYou: 'قمت بمسح المحادثة لدى الطرفين.',
      sysClearedByPartner: 'قام الطرف الآخر بمسح المحادثة لدى الطرفين.',
      sysPrivacyScreenshotSelf: 'تم تفعيل درع الخصوصية (رصد اختصار تصوير الشاشة). تم إشعار الطرف الآخر.',
      sysPrivacyScreenshotPeer: 'تنبيه خصوصية: ربما حاول الطرف الآخر التقاط صورة للشاشة.',
      sysPrivacyBlurPeer: 'تنبيه خصوصية: قام الطرف الآخر بتبديل التبويب أو تصغير النافذة.',
      sysCallStarted: 'بدأت المكالمة.',
      sysCallEnded: 'انتهت المكالمة.',
      sysCallDeclined: 'تم رفض المكالمة.',
      sysCallUnavailable: 'انتظر انضمام الطرف الآخر قبل بدء المكالمة.',

      // Toasts & Errors
      toastLinkCopied: 'تم نسخ رابط الدعوة',
      toastSoundMuted: 'تم كتم أصوات الإشعارات',
      toastSoundUnmuted: 'تم تفعيل أصوات الإشعارات',
      toastImageDownloaded: 'تم حفظ الصورة',
      toastImageError: 'تعذّر معالجة الصورة. يرجى تجربة ملف آخر.',
      toastMicDenied: 'يلزم السماح بالوصول للميكروفون لتسجيل الرسائل الصوتية.',
      toastMediaDenied: 'تم رفض إذن الكاميرا أو الميكروفون.',
      toastSwitchCamFailed: 'تعذّر تبديل الكاميرا على هذا الجهاز.',
      toastVoiceTooShort: 'الرسالة الصوتية قصيرة جداً.',
      toastRecordingNotSupported: 'التسجيل الصوتي غير مدعوم في هذا المتصفح.',
      errRoomNotFound: 'الغرفة غير موجودة أو انتهت صلاحيتها.',
      errRoomFull: 'هذه الغرفة ممتلئة (مخصصة لشخصين فقط).',
      errInvalidPin: 'رمز PIN غير صحيح. يرجى المحاولة مجدداً.',
      errPinRequired: 'هذه الغرفة تتطلب رمز PIN.',
      errTooManyAttempts: 'محاولات خاطئة كثيرة. يرجى الانتظار قليلاً.',
      errServerTimeout: 'لم يستجب الخادم خلال 5 ثوانٍ. يرجى التحقق من الاتصال والمحاولة مجدداً.',
      errSocketUnavailable: 'تعذّر الوصول إلى خادم الاتصال الفوري. يرجى تحديث الصفحة والمحاولة مجدداً.',
      errGeneric: 'حدث خطأ في الاتصال. يرجى المحاولة مرة أخرى.'
    }
  };

  let currentLang = 'en';
  let activeRoomId = null;
  const listeners = new Set();

  function detectInitialLang() {
    try {
      const saved = localStorage.getItem('alnil_lang');
      if (saved === 'ar' || saved === 'en') return saved;
    } catch {
      // ignore storage restrictions
    }
    const navLang = (navigator.language || 'en').toLowerCase();
    return navLang.startsWith('ar') ? 'ar' : 'en';
  }

  function t(key, params = {}) {
    const dict = TRANSLATIONS[currentLang] || TRANSLATIONS.en;
    let str = dict[key] ?? TRANSLATIONS.en[key] ?? key;
    for (const [k, v] of Object.entries(params)) {
      str = str.replace(`{${k}}`, String(v));
    }
    return str;
  }

  function updateDocumentTitle() {
    document.title = activeRoomId
      ? t('pageTitleInRoom', { room: activeRoomId })
      : t('pageTitle');
    const appleMeta = document.getElementById('appleAppTitleMeta');
    if (appleMeta) {
      appleMeta.setAttribute('content', t('appName'));
    }
  }

  function applyTranslations() {
    document.documentElement.lang = currentLang;
    document.documentElement.dir = currentLang === 'ar' ? 'rtl' : 'ltr';
    updateDocumentTitle();

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key) el.textContent = t(key);
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (key) el.setAttribute('placeholder', t(key));
    });

    document.querySelectorAll('[data-i18n-title]').forEach((el) => {
      const key = el.getAttribute('data-i18n-title');
      if (key) {
        const label = t(key);
        el.setAttribute('title', label);
        el.setAttribute('aria-label', label);
      }
    });

    listeners.forEach((cb) => cb(currentLang));
  }

  function setLang(lang) {
    if (lang !== 'ar' && lang !== 'en') return;
    currentLang = lang;
    try {
      localStorage.setItem('alnil_lang', lang);
    } catch {
      // ignore
    }
    applyTranslations();
  }

  function toggleLang() {
    setLang(currentLang === 'ar' ? 'en' : 'ar');
  }

  function setActiveRoom(roomId) {
    activeRoomId = roomId || null;
    updateDocumentTitle();
  }

  function onChange(cb) {
    listeners.add(cb);
    return () => listeners.delete(cb);
  }

  currentLang = detectInitialLang();

  window.AlNilI18n = {
    t,
    getLang: () => currentLang,
    setLang,
    toggleLang,
    applyTranslations,
    setActiveRoom,
    onChange
  };
})();
