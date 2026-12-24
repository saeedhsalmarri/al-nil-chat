(() => {
  'use strict';

  /**
   * Compress an uploaded image file client-side via Canvas.
   * Resizes longest edge to <= 1600px and encodes JPEG/WebP to keep ephemeral payloads crisp and fast.
   */
  function compressImage(file, maxDimension = 1600, quality = 0.78) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type || !file.type.startsWith('image/')) {
        return reject(new Error('INVALID_IMAGE_FILE'));
      }

      const objectUrl = URL.createObjectURL(file);
      const img = new Image();

      img.onload = () => {
        try {
          let { width, height } = img;
          if (width > maxDimension || height > maxDimension) {
            if (width >= height) {
              height = Math.round((height * maxDimension) / width);
              width = maxDimension;
            } else {
              width = Math.round((width * maxDimension) / height);
              height = maxDimension;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, width);
          canvas.height = Math.max(1, height);

          const ctx = canvas.getContext('2d');
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          // Use JPEG for broad mobile compatibility (iOS Safari + Android Chrome)
          let dataUrl = canvas.toDataURL('image/jpeg', quality);
          if (dataUrl.length > 6.5 * 1024 * 1024) {
            dataUrl = canvas.toDataURL('image/jpeg', 0.6);
          }

          URL.revokeObjectURL(objectUrl);
          resolve({
            dataUrl,
            width: canvas.width,
            height: canvas.height
          });
        } catch (err) {
          URL.revokeObjectURL(objectUrl);
          reject(err);
        }
      };

      img.onerror = (err) => {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      };

      img.src = objectUrl;
    });
  }

  /**
   * Select best mobile-compatible MediaRecorder MIME type (iOS Safari prefers audio/mp4; Chrome/Android prefers webm/opus).
   */
  function pickSupportedAudioMimeType() {
    if (typeof MediaRecorder === 'undefined') return '';
    const candidates = [
      'audio/mp4;codecs=mp4a.40.2',
      'audio/mp4',
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/ogg;codecs=opus'
    ];
    for (const mime of candidates) {
      try {
        if (MediaRecorder.isTypeSupported(mime)) {
          return mime;
        }
      } catch {
        // ignore unsupported query
      }
    }
    return '';
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = String(reader.result || '');
        const commaIdx = result.indexOf(',');
        resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  function base64ToBlobUrl(base64, mimeType) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: mimeType || 'audio/webm' });
    return URL.createObjectURL(blob);
  }

  function formatDuration(seconds) {
    const total = Math.max(0, Math.round(seconds || 0));
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  /**
   * Downsample arbitrary waveform readings into N smooth normalized bars for the inline audio player.
   */
  function normalizeWaveform(samples, barCount = 24) {
    if (!samples || samples.length === 0) {
      return Array.from({ length: barCount }, (_, i) => 0.25 + 0.45 * Math.abs(Math.sin(i * 0.65)));
    }
    const out = [];
    const step = samples.length / barCount;
    for (let i = 0; i < barCount; i += 1) {
      const start = Math.floor(i * step);
      const end = Math.max(start + 1, Math.floor((i + 1) * step));
      let sum = 0;
      for (let j = start; j < end && j < samples.length; j += 1) {
        sum += samples[j];
      }
      const avg = sum / Math.max(1, end - start);
      out.push(Math.max(0.14, Math.min(1, avg)));
    }
    return out;
  }

  /**
   * Mobile-friendly Voice Message Recorder with live amplitude sampling.
   */
  class VoiceRecorder {
    constructor({ onTick, onAmplitude, onAutoStop } = {}) {
      this.onTick = onTick;
      this.onAmplitude = onAmplitude;
      this.onAutoStop = onAutoStop;
      this.mediaStream = null;
      this.recorder = null;
      this.chunks = [];
      this.mimeType = '';
      this.startTime = 0;
      this.timerId = null;
      this.rafId = null;
      this.audioCtx = null;
      this.analyser = null;
      this.samples = [];
      this.isRecording = false;
      this.maxDurationSec = 120;
    }

    async start() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
        throw new Error('RECORDING_NOT_SUPPORTED');
      }

      if (window.AlNilPrivacy) {
        window.AlNilPrivacy.suppressNextBlur(5000);
      }

      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });

      this.mimeType = pickSupportedAudioMimeType();
      this.chunks = [];
      this.samples = [];

      const options = this.mimeType ? { mimeType: this.mimeType, audioBitsPerSecond: 48000 } : {};
      this.recorder = new MediaRecorder(this.mediaStream, options);
      if (!this.mimeType && this.recorder.mimeType) {
        this.mimeType = this.recorder.mimeType;
      }

      this.recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          this.chunks.push(e.data);
        }
      };

      // Setup live waveform analyser
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.audioCtx = new AudioCtx();
          const source = this.audioCtx.createMediaStreamSource(this.mediaStream);
          this.analyser = this.audioCtx.createAnalyser();
          this.analyser.fftSize = 64;
          source.connect(this.analyser);
          const dataArray = new Uint8Array(this.analyser.frequencyBinCount);

          const sampleLoop = () => {
            if (!this.isRecording || !this.analyser) return;
            this.analyser.getByteFrequencyData(dataArray);
            let sum = 0;
            for (let i = 0; i < dataArray.length; i += 1) {
              sum += dataArray[i];
            }
            const level = Math.min(1, (sum / dataArray.length) / 140);
            this.samples.push(Math.max(0.12, level));
            if (typeof this.onAmplitude === 'function') {
              this.onAmplitude(level, dataArray);
            }
            this.rafId = requestAnimationFrame(sampleLoop);
          };
          this.isRecording = true;
          sampleLoop();
        }
      } catch {
        this.isRecording = true;
      }

      this.isRecording = true;
      this.startTime = Date.now();
      this.recorder.start(200);

      this.timerId = window.setInterval(() => {
        const elapsed = (Date.now() - this.startTime) / 1000;
        if (typeof this.onTick === 'function') {
          this.onTick(elapsed);
        }
        if (elapsed >= this.maxDurationSec && typeof this.onAutoStop === 'function') {
          this.onAutoStop();
        }
      }, 200);
    }

    stop(cancel = false) {
      return new Promise((resolve) => {
        if (!this.isRecording || !this.recorder) {
          this.cleanup();
          return resolve(null);
        }

        const duration = Math.max(0, (Date.now() - this.startTime) / 1000);
        const capturedSamples = this.samples.slice();
        const recorder = this.recorder;
        const resolvedMime = (this.mimeType || recorder.mimeType || 'audio/webm').split(';')[0];

        this.isRecording = false;
        if (this.timerId) {
          clearInterval(this.timerId);
          this.timerId = null;
        }
        if (this.rafId) {
          cancelAnimationFrame(this.rafId);
          this.rafId = null;
        }

        recorder.onstop = async () => {
          const chunks = this.chunks.slice();
          this.cleanup();

          if (cancel || chunks.length === 0 || duration < 0.4) {
            return resolve(null);
          }

          try {
            const blob = new Blob(chunks, { type: resolvedMime });
            const audioData = await blobToBase64(blob);
            resolve({
              audioData,
              mimeType: resolvedMime,
              duration,
              waveform: normalizeWaveform(capturedSamples, 24)
            });
          } catch {
            resolve(null);
          }
        };

        try {
          if (recorder.state !== 'inactive') {
            recorder.stop();
          } else {
            this.cleanup();
            resolve(null);
          }
        } catch {
          this.cleanup();
          resolve(null);
        }
      });
    }

    cleanup() {
      this.isRecording = false;
      if (this.timerId) {
        clearInterval(this.timerId);
        this.timerId = null;
      }
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      if (this.mediaStream) {
        this.mediaStream.getTracks().forEach((track) => track.stop());
        this.mediaStream = null;
      }
      if (this.audioCtx) {
        this.audioCtx.close().catch(() => {});
        this.audioCtx = null;
      }
      this.analyser = null;
      this.recorder = null;
      this.chunks = [];
    }
  }

  window.AlNilMedia = {
    compressImage,
    VoiceRecorder,
    base64ToBlobUrl,
    formatDuration,
    normalizeWaveform
  };
})();
