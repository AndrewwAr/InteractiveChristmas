const statusLine = document.getElementById("status");
const scene = document.querySelector("a-scene");
const target = document.getElementById("target");
const startupTimer = setTimeout(() => {
  statusLine.textContent = "Still waiting for tracking. Check camera permission and your connection, then exit and try again.";
}, 30000);

function showStatus(message) {
  clearTimeout(startupTimer);
  statusLine.textContent = message;
}

scene.addEventListener("arReady", () => showStatus("Aim at the whole printed card."));
target.addEventListener("targetFound", () => showStatus(document.body.dataset.trackingLabel || "Tracking the angel."));
target.addEventListener("targetLost", () => showStatus("Card lost. Aim at the printed card again."));
scene.addEventListener("arError", () => showStatus("Camera or tracking unavailable. Allow camera access in Safari or Chrome, then exit and retry."));
window.addEventListener("unhandledrejection", () => showStatus("Tracking could not start. Exit the camera and retry in Safari or Chrome."));
window.addEventListener("DOMContentLoaded", () => {
  if (!window.AFRAME?.components["mindar-image"]) {
    showStatus("The tracking software could not load. Check your connection, then exit and retry.");
  }
});
window.addEventListener("pagehide", () => {
  document.querySelector("video")?.srcObject?.getTracks().forEach(track => track.stop());
});
