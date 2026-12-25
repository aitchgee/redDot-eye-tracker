# RedDot — Eye Movement Trainer (Mobile PWA)

A mobile-first Progressive Web App (PWA) for eye-movement training using crisp red dots moving in structured patterns or random trajectories.

## Features

- **Smooth Pursuit Patterns**: Horizontal, Vertical, Diagonal, Circle, Figure 8 (Infinity), Box Trace, and Spiral
- **Random & Saccade Modes**:
  - **Random Wander** — unpredictable smooth curved paths
  - **Random Jumps** — rapid saccadic jumps to well-spaced random targets
  - **Structured Jumps** — alternating left/right, up/down, and corner targets
  - **Peripheral Focus** — steady center anchor while spotting outer red dots
- **Guided Routines**: Daily Warmup (2m), Smooth Pursuit Focus (3m), Reflex & Saccades (2m), and Complete Eye Gym (5m)
- **Full Customization**: Speed (`0.3×`–`2.4×`), dot size (`10–42 px`), 1–5 dots, session timer (`Free`, `1m`, `2m`, `3m`, `5m`), motion trail, center focus pinpoint, soft red glow, audio chimes, and haptic feedback
- **High-Contrast Themes**: OLED Black, Dark Slate, Soft Light, and Warm Paper
- **Mobile-First Experience**: Fullscreen distraction-free canvas, auto-hiding HUD, tap-to-pause with live speed/pattern controls, Screen Wake Lock (prevents screen sleep mid-session), and offline PWA support

## Running Locally & Testing on Your Phone

Because the app uses ES modules and a Service Worker, serve it over HTTP rather than opening `index.html` directly via `file://`:

```bash
python3 -m http.server 8080
```

- **On this computer**: open `http://localhost:8080`
- **On your phone (same Wi-Fi)**: find your Mac's local IP address (e.g. `192.168.1.42`) and open `http://<your-mac-ip>:8080` in Safari (iOS) or Chrome (Android).

## Installing to Your Phone Home Screen

For full PWA offline install & Wake Lock on mobile, host the folder on any free HTTPS static host (such as GitHub Pages, Netlify, Cloudflare Pages, or Firebase Hosting):

- **iPhone (Safari)**: Open the URL → tap **Share** → **Add to Home Screen**
- **Android (Chrome)**: Open the URL → tap **Install** in the top bar (or Chrome menu → **Add to Home screen**)
