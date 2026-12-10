const music = window === window.top ? document.createElement("audio") : null;
const positionKey = "nativity-silent-night-position";
let context;
let gain;
let started = false;

// Use the Scan QR gesture to unlock the player silently. The tree reveal is
// asynchronous and mobile browsers may reject a first play request at that point.
export function prepareMusic() {
  if (!music || started || context || !window.AudioContext) return;
  context = new AudioContext();
  gain = context.createGain();
  gain.gain.value = 0;
  context.createMediaElementSource(music).connect(gain).connect(context.destination);
  context.resume().catch(() => {});
  music.play().then(() => {
    if (!started) {
      music.pause();
      music.currentTime = 0;
    }
  }).catch(() => {});
}

function playMusic() {
  if (!started || document.hidden) return;
  if (context?.state === "suspended") context.resume().catch(() => {});
  if (music.paused) music.play().catch(() => {});
}

function revealMusic() {
  if (!started) {
    started = true;
    music.currentTime = 0;
    if (gain) gain.gain.value = 1;
  }
  playMusic();
}

if (music) {
  music.loop = true;
  music.volume = 0.6;
  music.preload = "none";
  music.src = new URL("../assets/christmas-tree/silent-night.mp3", import.meta.url);
  document.body.append(music);
  // Other station pages may continue an already-revealed visit. Each fresh
  // entrance to the tree station waits for its own reveal.
  if (!document.querySelector('form[action="camera.html"], #gift-reveal')) {
    try {
      const saved = sessionStorage.getItem(positionKey);
      if (saved !== null) {
        started = true;
        music.currentTime = Number(saved) || 0;
        playMusic();
      }
    } catch { /* Session storage is optional. */ }
  }
  window.addEventListener("tree-revealed", revealMusic);
  window.addEventListener("tree-audio-gesture", playMusic);
  window.addEventListener("pagehide", () => {
    try {
      if (started) sessionStorage.setItem(positionKey, String(music.currentTime));
      else sessionStorage.removeItem(positionKey);
    } catch {}
    music.pause();
  });
  window.addEventListener("pageshow", playMusic);
  window.addEventListener("click", playMusic, { capture: true });
  window.addEventListener("keydown", playMusic);
  document.addEventListener("visibilitychange", playMusic);
}
