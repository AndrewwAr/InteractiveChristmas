const guide = document.querySelector("#guide");
const statusLine = document.querySelector("#status");
const scene = document.querySelector("a-scene");
const target = document.querySelector("#target");
const startup = setTimeout(() => {
  promptScan("Check your camera permission and connection. Exit the camera to try again.");
}, 30000);

function promptScan(message) {
  clearTimeout(startup);
  statusLine.textContent = message;
  guide.hidden = false;
}

scene.addEventListener("arReady", () => promptScan("Fit the Christmas tree QR inside the frame."));
target.addEventListener("targetFound", () => {
  clearTimeout(startup);
  guide.hidden = true;
});
target.addEventListener("targetLost", () => promptScan("Point back at the Christmas tree QR."));
scene.addEventListener("arError", () => promptScan("Allow camera access in Safari or Chrome, then exit and try again."));
window.addEventListener("unhandledrejection", () => promptScan("Tracking could not start. Exit and try again."));
if (!window.AFRAME?.components["mindar-image"]) {
  promptScan("Tracking could not load. Check your connection, then exit and retry.");
}
window.addEventListener("pagehide", () => {
  document.querySelector("video")?.srcObject?.getTracks().forEach(track => track.stop());
});
