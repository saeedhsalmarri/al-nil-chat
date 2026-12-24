# النيل · Al-Nil

Private, luxury-grade, ephemeral 1-on-1 communication web app with real-time text chat, voice messages, compressed image sharing, and peer-to-peer WebRTC video/audio calls.

## Highlights

- **Zero Persistence**: Strictly session-only in memory. No database, no disk storage, no user accounts. Everything vanishes when refreshed or closed.
- **Bilingual (Arabic RTL & English LTR)**: Instant one-tap language switcher (`العربية / EN`) translating all UI text, alerts, activity indicators, and browser tab title (`النيل` / `Al-Nil`).
- **Light & Dark Mode**: Clean alabaster Light Mode by default with a deep midnight-Nile Dark Mode toggle.
- **Ephemeral Media**:
  - Real-time text messages with synchronized **Clear Chat** for both participants.
  - Client-side compressed images with full-screen preview, moving watermark, and manual **Save / Download**.
  - Mobile-compatible voice messages (`audio/mp4` / `audio/webm`) with sleek inline waveform audio player.
  - Real-time typing (`Typing...` / `يكتب الآن...`) and voice recording (`Recording voice message...` / `يسجل رسالة صوتية...`) indicators.
- **Web Audio API Chimes**: Built-in synthesized notification sounds with quick mute/unmute toggle.
- **Peer-to-Peer WebRTC Calls**: Video & audio calls with floating controls (Mute, Toggle Camera, Switch Front/Back Camera, End Call).
- **Privacy Deterrents**: Disabled right-click, text selection, and image drag-and-drop; instant **Privacy Curtain** on blur/tab switch/screenshot shortcuts with peer alerts; subtle moving watermark over shared images and video calls.

## Local Development

```bash
npm install
npm start
```

The server listens on `process.env.PORT || 3000`.

## Deploying to Render

1. Push this directory to a GitHub repository.
2. On [Render](https://render.com), create a **New Web Service** (or use the included `render.yaml` Blueprint).
3. Render settings:
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/health`
4. *(Optional)* To improve WebRTC connectivity across restrictive mobile/corporate NATs, set an `ICE_SERVERS` JSON environment variable containing your TURN server credentials.
