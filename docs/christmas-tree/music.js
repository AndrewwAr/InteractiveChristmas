const music = window === window.top ? document.createElement("audio") : null;
const positionKey = "nativity-carol-position";

export function startMusic() {
  if (music?.paused && !document.hidden) {
    // Browsers that require user activation retry on the next ordinary interaction.
    music.play().catch(() => {});
  }
}

if (music) {
  music.loop = true;
  music.volume = 0.6;
  music.src = new URL("../assets/christmas-tree/oh-christmas-tree.mp3", import.meta.url);
  music.addEventListener("loadedmetadata", () => {
    try {
      const seconds = Number(sessionStorage.getItem(positionKey));
      if (seconds > 0 && seconds < music.duration) music.currentTime = seconds;
    } catch { /* Playback also works when storage is unavailable. */ }
  }, { once: true });
  document.body.append(music);
  window.addEventListener("pagehide", () => {
    try { sessionStorage.setItem(positionKey, String(music.currentTime)); } catch {}
    music.pause();
  });
  window.addEventListener("pageshow", startMusic);
  window.addEventListener("click", startMusic, { capture: true });
  window.addEventListener("keydown", startMusic);
  document.addEventListener("visibilitychange", startMusic);
  startMusic();
}
