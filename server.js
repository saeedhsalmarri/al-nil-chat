'use strict';

const crypto = require('crypto');
const http = require('http');
const path = require('path');
const express = require('express');
const compression = require('compression');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);

// Trust HTTPS reverse proxies (Render, Fly, Railway, Nginx, etc.)
app.set('trust proxy', 1);
app.disable('x-powered-by');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

// Strictly in-memory room directory (zero persistence, zero message/media storage)
const rooms = new Map();

// Light in-memory PIN attempt tracking per socket to prevent brute force
const pinAttempts = new Map();

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomId() {
  const randomSegment = (len) => {
    const bytes = crypto.randomBytes(len);
    let out = '';
    for (let i = 0; i < len; i += 1) {
      out += ROOM_ALPHABET[bytes[i] % ROOM_ALPHABET.length];
    }
    return out;
  };
  let candidate;
  do {
    candidate = `NIL-${randomSegment(4)}-${randomSegment(4)}`;
  } while (rooms.has(candidate));
  return candidate;
}

function normalizeRoomId(raw) {
  if (typeof raw !== 'string') return '';
  let cleaned = raw.trim();
  // Support pasting full URLs (e.g. https://al-nil.onrender.com/room/NIL-XXXX-XXXX)
  const roomPathMatch = cleaned.match(/\/room\/([A-Za-z0-9_-]+)/i);
  if (roomPathMatch) {
    cleaned = roomPathMatch[1];
  } else {
    const queryMatch = cleaned.match(/[?&]room=([A-Za-z0-9_-]+)/i);
    if (queryMatch) {
      cleaned = queryMatch[1];
    }
  }
  return cleaned.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24);
}

function hashPin(pin) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(pin, salt, 32).toString('hex');
  return { salt, hash };
}

function verifyPin(pin, salt, expectedHash) {
  if (typeof pin !== 'string' || !salt || !expectedHash) return false;
  const actual = crypto.scryptSync(pin, salt, 32);
  const expected = Buffer.from(expectedHash, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function getIceServers() {
  if (process.env.ICE_SERVERS) {
    try {
      const parsed = JSON.parse(process.env.ICE_SERVERS);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    } catch {
      // Fallback to default public STUN servers
    }
  }
  return [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun3.l.google.com:19302' }
  ];
}

// Security headers suitable for a private WebRTC communication app
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), display-capture=()');
  res.setHeader('Cache-Control', 'no-store');
  next();
});

app.use(compression());
app.use(express.json({ limit: '64kb' }));

// Static assets
app.use(
  express.static(PUBLIC_DIR, {
    etag: true,
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.html') || filePath.endsWith('.js') || filePath.endsWith('.css')) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      } else {
        res.setHeader('Cache-Control', 'public, max-age=3600');
      }
    }
  })
);

// Health check for Render
app.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    uptime: Math.floor(process.uptime())
  });
});

// Client WebRTC ICE configuration
app.get('/api/config', (_req, res) => {
  res.json({
    iceServers: getIceServers()
  });
});

// Lightweight room inspection endpoint (returns no secrets)
app.get('/api/room/:roomId', (req, res) => {
  const roomId = normalizeRoomId(req.params.roomId);
  const room = rooms.get(roomId);
  if (!room) {
    return res.json({
      exists: false,
      hasPin: false,
      isFull: false,
      participantCount: 0
    });
  }
  return res.json({
    exists: true,
    roomId: room.id,
    hasPin: room.hasPin,
    isFull: room.participants.size >= 2,
    participantCount: room.participants.size
  });
});

// Direct room URLs serve the SPA
app.get('/room/:roomId', (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

// Fallback route
app.get('*', (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

// Socket.io configured for mobile previews, proxies, Render HTTPS, & ephemeral media transfer
const io = new Server(server, {
  cors: {
    origin: true,
    credentials: true,
    methods: ['GET', 'POST']
  },
  transports: ['polling', 'websocket'],
  allowUpgrades: true,
  allowEIO3: false,
  pingTimeout: 30000,
  pingInterval: 15000,
  maxHttpBufferSize: 12 * 1024 * 1024 // 12 MB ceiling for compressed images / voice messages
});

function leaveCurrentRoom(socket, notifyPeer = true) {
  const roomId = socket.data.roomId;
  if (!roomId) return;

  const room = rooms.get(roomId);
  socket.leave(roomId);
  socket.data.roomId = null;

  if (!room) return;
  room.participants.delete(socket.id);

  if (notifyPeer && room.participants.size > 0) {
    socket.to(roomId).emit('activity:status', { type: 'idle' });
    socket.to(roomId).emit('room:peer-left', {
      participantCount: room.participants.size
    });
  }

  // Immediately delete empty rooms from memory
  if (room.participants.size === 0) {
    rooms.delete(roomId);
  }
}

io.on('connection', (socket) => {
  socket.data.roomId = null;

  socket.on('room:create', (payload, ack) => {
    const callback = typeof ack === 'function' ? ack : () => {};
    try {
      leaveCurrentRoom(socket, true);

      const rawPin = typeof payload?.pin === 'string' ? payload.pin.trim() : '';
      if (rawPin.length > 32) {
        return callback({ ok: false, error: 'PIN_TOO_LONG' });
      }

      const roomId = generateRoomId();
      const hasPin = rawPin.length > 0;
      const pinRecord = hasPin ? hashPin(rawPin) : { salt: null, hash: null };

      const room = {
        id: roomId,
        hasPin,
        pinSalt: pinRecord.salt,
        pinHash: pinRecord.hash,
        participants: new Set([socket.id]),
        createdAt: Date.now()
      };

      rooms.set(roomId, room);
      socket.join(roomId);
      socket.data.roomId = roomId;

      return callback({
        ok: true,
        roomId,
        hasPin,
        participantCount: room.participants.size
      });
    } catch {
      return callback({ ok: false, error: 'CREATE_FAILED' });
    }
  });

  socket.on('room:inspect', (payload, ack) => {
    const callback = typeof ack === 'function' ? ack : () => {};
    const roomId = normalizeRoomId(payload?.roomId || '');
    const room = rooms.get(roomId);
    if (!room) {
      return callback({
        ok: true,
        exists: false,
        hasPin: false,
        isFull: false,
        participantCount: 0
      });
    }
    return callback({
      ok: true,
      exists: true,
      roomId: room.id,
      hasPin: room.hasPin,
      isFull: room.participants.size >= 2,
      participantCount: room.participants.size
    });
  });

  socket.on('room:join', (payload, ack) => {
    const callback = typeof ack === 'function' ? ack : () => {};
    const roomId = normalizeRoomId(payload?.roomId || '');
    const pin = typeof payload?.pin === 'string' ? payload.pin.trim() : '';

    if (!roomId) {
      return callback({ ok: false, error: 'INVALID_ROOM' });
    }

    const room = rooms.get(roomId);
    if (!room) {
      return callback({ ok: false, error: 'ROOM_NOT_FOUND' });
    }

    if (room.participants.has(socket.id)) {
      return callback({
        ok: true,
        roomId: room.id,
        hasPin: room.hasPin,
        participantCount: room.participants.size
      });
    }

    if (room.participants.size >= 2) {
      return callback({ ok: false, error: 'ROOM_FULL' });
    }

    if (room.hasPin) {
      const now = Date.now();
      const attemptInfo = pinAttempts.get(socket.id) || { count: 0, resetAt: now + 60000 };
      if (now > attemptInfo.resetAt) {
        attemptInfo.count = 0;
        attemptInfo.resetAt = now + 60000;
      }
      if (attemptInfo.count >= 8) {
        return callback({ ok: false, error: 'TOO_MANY_ATTEMPTS' });
      }
      if (!pin) {
        return callback({ ok: false, error: 'PIN_REQUIRED' });
      }
      if (!verifyPin(pin, room.pinSalt, room.pinHash)) {
        attemptInfo.count += 1;
        pinAttempts.set(socket.id, attemptInfo);
        return callback({ ok: false, error: 'INVALID_PIN' });
      }
      pinAttempts.delete(socket.id);
    }

    leaveCurrentRoom(socket, true);

    room.participants.add(socket.id);
    socket.join(room.id);
    socket.data.roomId = room.id;

    socket.to(room.id).emit('room:peer-joined', {
      participantCount: room.participants.size
    });

    return callback({
      ok: true,
      roomId: room.id,
      hasPin: room.hasPin,
      participantCount: room.participants.size
    });
  });

  socket.on('room:leave', (ack) => {
    leaveCurrentRoom(socket, true);
    if (typeof ack === 'function') ack({ ok: true });
  });

  // Ephemeral text message relay (never saved)
  socket.on('chat:message', (payload, ack) => {
    const callback = typeof ack === 'function' ? ack : () => {};
    const roomId = socket.data.roomId;
    if (!roomId || !rooms.has(roomId)) {
      return callback({ ok: false, error: 'NOT_IN_ROOM' });
    }
    const text = typeof payload?.text === 'string' ? payload.text.trim() : '';
    if (!text || text.length > 8000) {
      return callback({ ok: false, error: 'INVALID_MESSAGE' });
    }

    const message = {
      id: typeof payload?.id === 'string' ? payload.id.slice(0, 64) : crypto.randomUUID(),
      text,
      timestamp: Date.now()
    };

    socket.to(roomId).emit('chat:message', message);
    return callback({ ok: true, id: message.id, timestamp: message.timestamp });
  });

  // Ephemeral compressed image relay (never saved)
  socket.on('chat:image', (payload, ack) => {
    const callback = typeof ack === 'function' ? ack : () => {};
    const roomId = socket.data.roomId;
    if (!roomId || !rooms.has(roomId)) {
      return callback({ ok: false, error: 'NOT_IN_ROOM' });
    }
    const dataUrl = typeof payload?.dataUrl === 'string' ? payload.dataUrl : '';
    if (!dataUrl.startsWith('data:image/') || dataUrl.length > 9 * 1024 * 1024) {
      return callback({ ok: false, error: 'INVALID_IMAGE' });
    }

    const imageMsg = {
      id: typeof payload?.id === 'string' ? payload.id.slice(0, 64) : crypto.randomUUID(),
      dataUrl,
      width: Number.isFinite(payload?.width) ? payload.width : undefined,
      height: Number.isFinite(payload?.height) ? payload.height : undefined,
      timestamp: Date.now()
    };

    socket.to(roomId).emit('chat:image', imageMsg);
    return callback({ ok: true, id: imageMsg.id, timestamp: imageMsg.timestamp });
  });

  // Ephemeral voice message relay (never saved)
  socket.on('chat:voice', (payload, ack) => {
    const callback = typeof ack === 'function' ? ack : () => {};
    const roomId = socket.data.roomId;
    if (!roomId || !rooms.has(roomId)) {
      return callback({ ok: false, error: 'NOT_IN_ROOM' });
    }
    const audioData = typeof payload?.audioData === 'string' ? payload.audioData : '';
    const mimeType = typeof payload?.mimeType === 'string' ? payload.mimeType : 'audio/webm';
    if (!audioData || audioData.length > 7 * 1024 * 1024 || !mimeType.startsWith('audio/')) {
      return callback({ ok: false, error: 'INVALID_VOICE' });
    }

    const duration = Math.max(0, Math.min(300, Number(payload?.duration) || 0));
    const waveform = Array.isArray(payload?.waveform)
      ? payload.waveform.slice(0, 40).map((v) => Math.max(0.08, Math.min(1, Number(v) || 0.2)))
      : [];

    const voiceMsg = {
      id: typeof payload?.id === 'string' ? payload.id.slice(0, 64) : crypto.randomUUID(),
      audioData,
      mimeType: mimeType.slice(0, 64),
      duration,
      waveform,
      timestamp: Date.now()
    };

    socket.to(roomId).emit('chat:voice', voiceMsg);
    return callback({ ok: true, id: voiceMsg.id, timestamp: voiceMsg.timestamp });
  });

  // Synchronized clear chat for both participants
  socket.on('chat:clear', (ack) => {
    const roomId = socket.data.roomId;
    if (!roomId || !rooms.has(roomId)) {
      if (typeof ack === 'function') ack({ ok: false });
      return;
    }
    socket.to(roomId).emit('chat:clear', { timestamp: Date.now() });
    if (typeof ack === 'function') ack({ ok: true, timestamp: Date.now() });
  });

  // Real-time typing / voice recording indicators
  socket.on('activity:status', (payload) => {
    const roomId = socket.data.roomId;
    if (!roomId || !rooms.has(roomId)) return;
    const type = ['typing', 'recording', 'idle'].includes(payload?.type) ? payload.type : 'idle';
    socket.to(roomId).emit('activity:status', { type });
  });

  // Anti-screenshot & privacy curtain alerts relayed to peer
  socket.on('privacy:alert', (payload) => {
    const roomId = socket.data.roomId;
    if (!roomId || !rooms.has(roomId)) return;
    const allowedReasons = ['screenshot', 'blur', 'tab_switch'];
    const reason = allowedReasons.includes(payload?.reason) ? payload.reason : 'blur';
    socket.to(roomId).emit('privacy:alert', {
      reason,
      timestamp: Date.now()
    });
  });

  // WebRTC Peer-to-Peer Call Signaling
  const relaySignal = (eventName, sanitizer) => {
    socket.on(eventName, (payload) => {
      const roomId = socket.data.roomId;
      if (!roomId || !rooms.has(roomId)) return;
      const data = sanitizer ? sanitizer(payload || {}) : payload || {};
      socket.to(roomId).emit(eventName, data);
    });
  };

  relaySignal('call:request', (p) => ({
    callType: p.callType === 'video' ? 'video' : 'audio'
  }));
  relaySignal('call:accept', (p) => ({
    callType: p.callType === 'video' ? 'video' : 'audio'
  }));
  relaySignal('call:reject', (p) => ({
    reason: typeof p.reason === 'string' ? p.reason.slice(0, 40) : 'declined'
  }));
  relaySignal('call:offer', (p) => ({
    sdp: p.sdp,
    callType: p.callType === 'video' ? 'video' : 'audio'
  }));
  relaySignal('call:answer', (p) => ({
    sdp: p.sdp
  }));
  relaySignal('call:ice-candidate', (p) => ({
    candidate: p.candidate
  }));
  relaySignal('call:end', (p) => ({
    reason: typeof p.reason === 'string' ? p.reason.slice(0, 40) : 'ended'
  }));
  relaySignal('call:media-state', (p) => ({
    audioEnabled: Boolean(p.audioEnabled),
    videoEnabled: Boolean(p.videoEnabled)
  }));

  socket.on('disconnect', () => {
    pinAttempts.delete(socket.id);
    leaveCurrentRoom(socket, true);
  });
});

server.listen(PORT, () => {
  console.log(`Al-Nil (النيل) server listening on port ${PORT}`);
});
