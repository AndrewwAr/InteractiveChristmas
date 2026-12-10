const ownsMusic = window === window.top;
const music = ownsMusic ? new Audio("../assets/christmas-tree/music-box.mp3") : null;
const control = document.createElement("button");
let muted = false;

export function startMusic() {
  if (!music || muted) return;
  music.play().catch(() => {
    // Mobile browsers can require a tap before the first audible playback.
    if (document.querySelector("iframe") || document.querySelector("a-scene")) control.hidden = false;
  });
}

if (music) {
  music.loop = true;
  music.volume = 0.6;
  control.type = "button";
  control.textContent = "Play music";
  control.hidden = true;
  control.style.cssText = "position:fixed;z-index:9;top:max(1rem,env(safe-area-inset-top));left:1rem;padding:.55rem .85rem;border:1px solid #dbc590;border-radius:2rem;background:#143b31;color:#fff7df;font:500 .9rem/1.4 system-ui;cursor:pointer";
  document.body.append(control);
  music.addEventListener("playing", () => {
    control.hidden = false;
    control.textContent = "Mute music";
  });
  music.addEventListener("pause", () => { control.textContent = "Play music"; });
  control.addEventListener("click", () => {
    muted = !music.paused;
    if (muted) music.pause();
    else startMusic();
  });
  window.addEventListener("click", event => {
    if (event.target !== control && music.paused) startMusic();
  }, { once: true });
  startMusic();
}
