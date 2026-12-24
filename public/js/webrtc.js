(() => {
  'use strict';

  class WebRTCManager {
    constructor({ socket, onSystemNotice, onToast }) {
      this.socket = socket;
      this.onSystemNotice = onSystemNotice;
      this.onToast = onToast;

      this.iceServers = [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' }
      ];

      this.pc = null;
      this.localStream = null;
      this.remoteStream = null;
      this.pendingIceCandidates = [];
      this.inCall = false;
      this.callType = 'video'; // 'video' | 'audio'
      this.facingMode = 'user'; // 'user' | 'environment'
      this.audioEnabled = true;
      this.videoEnabled = true;
      this.incomingCallType = null;
      this.callStartTime = null;
      this.callTimerInterval = null;

      // DOM elements
      this.incomingModal = document.getElementById('incomingCallModal');
      this.incomingTitle = document.getElementById('incomingCallTitle');
      this.acceptBtn = document.getElementById('acceptCallBtn');
      this.declineBtn = document.getElementById('declineCallBtn');

      this.overlay = document.getElementById('callOverlay');
      this.remoteVideo = document.getElementById('remoteVideo');
      this.localVideo = document.getElementById('localVideo');
      this.localVideoContainer = document.getElementById('localVideoContainer');
      this.audioCallStage = document.getElementById('audioCallStage');
      this.callStatusLabel = document.getElementById('callStatusLabel');
      this.callTimerEl = document.getElementById('callTimer');
      this.callTypeBadge = document.getElementById('callTypeBadge');
      this.remoteMutedBadge = document.getElementById('remoteMutedBadge');

      this.muteBtn = document.getElementById('callMuteBtn');
      this.cameraBtn = document.getElementById('callCameraBtn');
      this.switchCamBtn = document.getElementById('callSwitchCamBtn');
      this.endBtn = document.getElementById('callEndBtn');

      this.loadIceConfig();
      this.bindUI();
      this.bindSignaling();
    }

    async loadIceConfig() {
      try {
        const res = await fetch('/api/config');
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.iceServers) && data.iceServers.length > 0) {
            this.iceServers = data.iceServers;
          }
        }
      } catch {
        // Use built-in STUN fallback
      }
    }

    bindUI() {
      this.acceptBtn.addEventListener('click', () => this.acceptIncomingCall());
      this.declineBtn.addEventListener('click', () => this.declineIncomingCall());
      this.muteBtn.addEventListener('click', () => this.toggleMute());
      this.cameraBtn.addEventListener('click', () => this.toggleCamera());
      this.switchCamBtn.addEventListener('click', () => this.switchCamera());
      this.endBtn.addEventListener('click', () => this.endCall(true));
    }

    bindSignaling() {
      this.socket.on('call:request', ({ callType }) => {
        if (this.inCall) {
          this.socket.emit('call:reject', { reason: 'busy' });
          return;
        }
        this.incomingCallType = callType === 'video' ? 'video' : 'audio';
        this.showIncomingBanner(this.incomingCallType);
      });

      this.socket.on('call:accept', async ({ callType }) => {
        if (!this.inCall) return;
        this.setCallStatus('callConnecting');
        try {
          await this.createAndSendOffer(callType || this.callType);
        } catch {
          this.endCall(true);
        }
      });

      this.socket.on('call:reject', () => {
        if (!this.inCall) return;
        this.onSystemNotice('sysCallDeclined');
        this.teardownCall();
      });

      this.socket.on('call:offer', async ({ sdp, callType }) => {
        if (!sdp) return;
        if (!this.inCall) return;
        try {
          if (!this.pc) {
            this.createPeerConnection();
          }
          await this.pc.setRemoteDescription(new RTCSessionDescription(sdp));
          await this.flushIceCandidates();
          const answer = await this.pc.createAnswer();
          await this.pc.setLocalDescription(answer);
          this.socket.emit('call:answer', { sdp: this.pc.localDescription });
          this.setCallStatus('callConnected');
          if (callType) this.callType = callType;
          this.updateStageVisibility();
        } catch {
          this.endCall(true);
        }
      });

      this.socket.on('call:answer', async ({ sdp }) => {
        if (!sdp || !this.pc) return;
        try {
          await this.pc.setRemoteDescription(new RTCSessionDescription(sdp));
          await this.flushIceCandidates();
          this.setCallStatus('callConnected');
          this.startCallTimer();
        } catch {
          this.endCall(true);
        }
      });

      this.socket.on('call:ice-candidate', async ({ candidate }) => {
        if (!candidate) return;
        try {
          if (this.pc && this.pc.remoteDescription && this.pc.remoteDescription.type) {
            await this.pc.addIceCandidate(new RTCIceCandidate(candidate));
          } else {
            this.pendingIceCandidates.push(candidate);
          }
        } catch {
          // Ignore stale ICE candidates
        }
      });

      this.socket.on('call:media-state', ({ audioEnabled, videoEnabled }) => {
        if (this.remoteMutedBadge) {
          this.remoteMutedBadge.classList.toggle('hidden', audioEnabled !== false);
        }
        this.remoteVideoEnabled = videoEnabled !== false;
        this.updateStageVisibility();
      });

      this.socket.on('call:end', () => {
        if (this.inCall || this.incomingCallType) {
          this.hideIncomingBanner();
          if (this.inCall) {
            this.onSystemNotice('sysCallEnded');
          }
          this.teardownCall();
        }
      });
    }

    async flushIceCandidates() {
      if (!this.pc || this.pendingIceCandidates.length === 0) return;
      const queued = this.pendingIceCandidates.splice(0);
      for (const candidate of queued) {
        try {
          await this.pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch {
          // ignore
        }
      }
    }

    showIncomingBanner(callType) {
      const key = callType === 'video' ? 'incomingVideoCall' : 'incomingAudioCall';
      this.incomingTitle.setAttribute('data-i18n', key);
      this.incomingTitle.textContent = window.AlNilI18n.t(key);
      this.incomingModal.classList.remove('hidden');
      window.AlNilSound.startIncomingRing();
    }

    hideIncomingBanner() {
      this.incomingCallType = null;
      this.incomingModal.classList.add('hidden');
      window.AlNilSound.stopIncomingRing();
    }

    async acquireMedia(wantVideo) {
      if (window.AlNilPrivacy) {
        window.AlNilPrivacy.suppressNextBlur(6000);
      }

      const constraints = {
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        },
        video: wantVideo
          ? {
              facingMode: this.facingMode,
              width: { ideal: 1280 },
              height: { ideal: 720 }
            }
          : false
      };

      try {
        return await navigator.mediaDevices.getUserMedia(constraints);
      } catch (err) {
        // If video fails (e.g., no webcam), retry audio-only smoothly
        if (wantVideo) {
          try {
            const audioOnly = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
            this.videoEnabled = false;
            return audioOnly;
          } catch {
            throw err;
          }
        }
        throw err;
      }
    }

    async startCall(callType) {
      if (this.inCall) return;
      this.callType = callType === 'video' ? 'video' : 'audio';
      this.facingMode = 'user';
      this.audioEnabled = true;
      this.videoEnabled = this.callType === 'video';
      this.remoteVideoEnabled = this.callType === 'video';

      try {
        this.localStream = await this.acquireMedia(this.callType === 'video');
      } catch {
        this.onToast('toastMediaDenied');
        return;
      }

      this.inCall = true;
      this.showCallOverlay();
      this.setCallStatus('callCalling');
      this.attachLocalStream();
      this.createPeerConnection();
      this.socket.emit('call:request', { callType: this.callType });
      this.onSystemNotice('sysCallStarted');
    }

    async acceptIncomingCall() {
      const callType = this.incomingCallType || 'audio';
      this.hideIncomingBanner();

      this.callType = callType;
      this.facingMode = 'user';
      this.audioEnabled = true;
      this.videoEnabled = callType === 'video';
      this.remoteVideoEnabled = callType === 'video';

      try {
        this.localStream = await this.acquireMedia(callType === 'video');
      } catch {
        this.onToast('toastMediaDenied');
        this.socket.emit('call:reject', { reason: 'permission_denied' });
        return;
      }

      this.inCall = true;
      this.showCallOverlay();
      this.setCallStatus('callConnecting');
      this.attachLocalStream();
      this.createPeerConnection();
      this.socket.emit('call:accept', { callType });
      this.emitMediaState();
      this.onSystemNotice('sysCallStarted');
    }

    declineIncomingCall() {
      this.hideIncomingBanner();
      this.socket.emit('call:reject', { reason: 'declined' });
    }

    createPeerConnection() {
      if (this.pc) {
        try { this.pc.close(); } catch { /* ignore */ }
      }

      this.pendingIceCandidates = [];
      this.pc = new RTCPeerConnection({ iceServers: this.iceServers });
      this.remoteStream = new MediaStream();
      this.remoteVideo.srcObject = this.remoteStream;

      if (this.localStream) {
        this.localStream.getTracks().forEach((track) => {
          this.pc.addTrack(track, this.localStream);
        });
      }

      this.pc.onicecandidate = (event) => {
        if (event.candidate) {
          this.socket.emit('call:ice-candidate', { candidate: event.candidate });
        }
      };

      this.pc.ontrack = (event) => {
        if (event.streams && event.streams[0]) {
          event.streams[0].getTracks().forEach((track) => {
            if (!this.remoteStream.getTracks().some((t) => t.id === track.id)) {
              this.remoteStream.addTrack(track);
            }
          });
        } else if (event.track) {
          this.remoteStream.addTrack(event.track);
        }
        this.remoteVideo.srcObject = this.remoteStream;
        this.remoteVideo.play().catch(() => {});
        this.updateStageVisibility();
      };

      this.pc.onconnectionstatechange = () => {
        if (!this.pc) return;
        const state = this.pc.connectionState;
        if (state === 'connected') {
          this.setCallStatus('callConnected');
          this.startCallTimer();
        } else if (state === 'failed' || state === 'disconnected') {
          this.setCallStatus('statusReconnecting');
        }
      };
    }

    async createAndSendOffer(callType) {
      if (!this.pc) this.createPeerConnection();
      const offer = await this.pc.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: true
      });
      await this.pc.setLocalDescription(offer);
      this.socket.emit('call:offer', {
        sdp: this.pc.localDescription,
        callType
      });
      this.emitMediaState();
    }

    attachLocalStream() {
      this.localVideo.srcObject = this.localStream;
      this.localVideo.classList.toggle('mirrored', this.facingMode === 'user');
      this.localVideo.play().catch(() => {});
      this.updateControlStates();
      this.updateStageVisibility();
    }

    toggleMute() {
      if (!this.localStream) return;
      this.audioEnabled = !this.audioEnabled;
      this.localStream.getAudioTracks().forEach((track) => {
        track.enabled = this.audioEnabled;
      });
      this.updateControlStates();
      this.emitMediaState();
    }

    async toggleCamera() {
      if (!this.localStream) return;
      const videoTracks = this.localStream.getVideoTracks();

      if (videoTracks.length > 0) {
        this.videoEnabled = !this.videoEnabled;
        videoTracks.forEach((track) => {
          track.enabled = this.videoEnabled;
        });
      } else {
        // Started as audio-only: seamlessly upgrade to video
        try {
          if (window.AlNilPrivacy) window.AlNilPrivacy.suppressNextBlur(4000);
          const camStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: this.facingMode, width: { ideal: 1280 }, height: { ideal: 720 } }
          });
          const newTrack = camStream.getVideoTracks()[0];
          if (newTrack) {
            this.localStream.addTrack(newTrack);
            this.videoEnabled = true;
            this.callType = 'video';
            if (this.pc) {
              const sender = this.pc.getSenders().find((s) => s.track && s.track.kind === 'video');
              if (sender) {
                await sender.replaceTrack(newTrack);
              } else {
                this.pc.addTrack(newTrack, this.localStream);
                await this.createAndSendOffer('video');
              }
            }
          }
        } catch {
          this.onToast('toastMediaDenied');
          return;
        }
      }

      this.attachLocalStream();
      this.emitMediaState();
    }

    async switchCamera() {
      if (!this.localStream || !this.videoEnabled) {
        this.onToast('toastSwitchCamFailed');
        return;
      }

      const nextFacing = this.facingMode === 'user' ? 'environment' : 'user';
      try {
        if (window.AlNilPrivacy) window.AlNilPrivacy.suppressNextBlur(3500);
        const newStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: nextFacing }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false
        });
        const newVideoTrack = newStream.getVideoTracks()[0];
        if (!newVideoTrack) throw new Error('NO_CAMERA_TRACK');

        const oldVideoTracks = this.localStream.getVideoTracks();
        if (this.pc) {
          const sender = this.pc.getSenders().find((s) => s.track && s.track.kind === 'video');
          if (sender) {
            await sender.replaceTrack(newVideoTrack);
          }
        }

        oldVideoTracks.forEach((t) => {
          t.stop();
          this.localStream.removeTrack(t);
        });
        this.localStream.addTrack(newVideoTrack);
        this.facingMode = nextFacing;
        this.attachLocalStream();
      } catch {
        this.onToast('toastSwitchCamFailed');
      }
    }

    emitMediaState() {
      this.socket.emit('call:media-state', {
        audioEnabled: this.audioEnabled,
        videoEnabled: this.videoEnabled
      });
    }

    showCallOverlay() {
      this.overlay.classList.remove('hidden');
      this.remoteMutedBadge.classList.add('hidden');
      this.callTimerEl.textContent = '00:00';
      const badgeKey = this.callType === 'video' ? 'videoCall' : 'audioCall';
      this.callTypeBadge.setAttribute('data-i18n', badgeKey);
      this.callTypeBadge.textContent = window.AlNilI18n.t(badgeKey);
      this.updateControlStates();
      this.updateStageVisibility();
      if (window.AlNilPrivacy) {
        window.AlNilPrivacy.updateAllWatermarks();
      }
    }

    setCallStatus(i18nKey) {
      this.callStatusLabel.setAttribute('data-i18n', i18nKey);
      this.callStatusLabel.textContent = window.AlNilI18n.t(i18nKey);
    }

    updateStageVisibility() {
      const hasRemoteVideo =
        this.remoteStream &&
        this.remoteStream.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled) &&
        this.remoteVideoEnabled !== false;

      this.remoteVideo.classList.toggle('hidden', !hasRemoteVideo);
      this.audioCallStage.classList.toggle('hidden', hasRemoteVideo);

      const hasLocalVideo =
        this.videoEnabled &&
        this.localStream &&
        this.localStream.getVideoTracks().length > 0;
      this.localVideoContainer.classList.toggle('hidden', !hasLocalVideo);

      this.switchCamBtn.classList.toggle('hidden', !hasLocalVideo);
    }

    updateControlStates() {
      const t = window.AlNilI18n.t;
      this.muteBtn.classList.toggle('is-off', !this.audioEnabled);
      this.muteBtn.querySelector('.icon-mic-on').classList.toggle('hidden', !this.audioEnabled);
      this.muteBtn.querySelector('.icon-mic-off').classList.toggle('hidden', this.audioEnabled);
      const muteLabel = this.muteBtn.querySelector('.call-ctrl-label');
      const muteKey = this.audioEnabled ? 'ctrlMute' : 'ctrlUnmute';
      muteLabel.setAttribute('data-i18n', muteKey);
      muteLabel.textContent = t(muteKey);

      this.cameraBtn.classList.toggle('is-off', !this.videoEnabled);
      this.cameraBtn.querySelector('.icon-cam-on').classList.toggle('hidden', !this.videoEnabled);
      this.cameraBtn.querySelector('.icon-cam-off').classList.toggle('hidden', this.videoEnabled);
    }

    startCallTimer() {
      if (this.callTimerInterval) return;
      this.callStartTime = Date.now();
      this.callTimerInterval = window.setInterval(() => {
        const secs = Math.floor((Date.now() - this.callStartTime) / 1000);
        this.callTimerEl.textContent = window.AlNilMedia.formatDuration(secs);
      }, 1000);
    }

    endCall(notifyPeer = true) {
      this.hideIncomingBanner();
      if (notifyPeer && this.inCall) {
        this.socket.emit('call:end', { reason: 'ended' });
        this.onSystemNotice('sysCallEnded');
      }
      this.teardownCall();
    }

    teardownCall() {
      this.inCall = false;
      this.pendingIceCandidates = [];
      if (this.callTimerInterval) {
        clearInterval(this.callTimerInterval);
        this.callTimerInterval = null;
      }
      this.callStartTime = null;

      if (this.pc) {
        try {
          this.pc.ontrack = null;
          this.pc.onicecandidate = null;
          this.pc.onconnectionstatechange = null;
          this.pc.close();
        } catch {
          // ignore
        }
        this.pc = null;
      }

      if (this.localStream) {
        this.localStream.getTracks().forEach((t) => t.stop());
        this.localStream = null;
      }

      this.remoteStream = null;
      this.remoteVideo.srcObject = null;
      this.localVideo.srcObject = null;
      this.overlay.classList.add('hidden');
    }
  }

  window.AlNilWebRTC = WebRTCManager;
})();
