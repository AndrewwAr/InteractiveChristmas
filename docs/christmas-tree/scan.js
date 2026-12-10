const guide = document.querySelector("#guide");
const statusLine = document.querySelector("#status");
const scene = document.querySelector("a-scene");
const target = document.querySelector("#target");
const gift = document.querySelector("#gift-reveal");
const model = target.querySelector("a-gltf-model");
const startup = document.querySelector("#camera-startup");
window.parent.dispatchEvent(new Event("camera-startup-mounted"));

function finishStartup() {
  startup.hidden = true;
  if (!placed) guide.hidden = false;
}

let revealTimer;
let revealed = false;
let mapped = false;
let placed = false;
let failed = false;

function promptScan(message) {
  guide.hidden = false;
  statusLine.textContent = message;
}

function placementLost() {
  clearTimeout(revealTimer);
  revealTimer = undefined;
  gift.hidden = true;
  placed = false;
  scene.components["qr-placement"]?.resetSamples();
  target.object3D.visible = false;
  if (mapped && !failed) scene.addState("scanning-qr");
  else scene.removeState("scanning-qr");
  target.emit("targetLost");
  if (!failed) promptScan(mapped ? "Fit the Christmas tree QR inside the frame." :
    "Move slowly with the QR and nearby details in view to locate the tree.");
}

function placeTree({ detail }) {
  if (failed || placed || !mapped || detail.name !== "tree-qr") return;
  // The QR pose and the tracked camera share the scene's coordinate system.
  // Keep this transform after acquisition, even if the image moves or disappears.
  const anchor = target.object3D;
  anchor.position.copy(detail.position);
  placed = true;
  scene.removeState("scanning-qr");
  guide.hidden = true;
  if (revealed) {
    showLoadedTree();
    return;
  }
  gift.hidden = false;
  const delay = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1150;
  revealTimer = setTimeout(() => {
    revealTimer = undefined;
    showLoadedTree();
  }, delay);
}

function showLoadedTree() {
  if (failed || !placed || revealTimer !== undefined || !model.getObject3D("mesh")) return;
  gift.hidden = true;
  if (!target.object3D.visible) {
    // The straw topper lies in the model's XY plane. Turn its broad face
    // toward the viewer once, so the tree remains fixed as visitors walk around.
    const camera = scene.camera;
    const facing = camera.getWorldPosition(new THREE.Vector3()).sub(target.object3D.position);
    if (Math.hypot(facing.x, facing.z) < 0.05) {
      // Looking straight down: use the bottom of the phone screen as the front.
      facing.set(0, -1, 0).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion()));
    }
    model.object3D.rotation.y = Math.atan2(facing.x, facing.z);
  }
  target.object3D.visible = true;
  if (!revealed) {
    revealed = true;
    window.parent.dispatchEvent(new Event("tree-revealed"));
  }
  target.emit("targetFound");
}

window.addEventListener("click", () => {
  if (revealed) window.parent.dispatchEvent(new Event("tree-audio-gesture"));
});

model.addEventListener("model-loaded", showLoadedTree);
model.addEventListener("model-error", () => {
  finishStartup();
  failed = true;
  placementLost();
  promptScan("The tree could not load. Check your connection, then exit and retry.");
});
scene.addEventListener("xrtrackingstatus", ({ detail }) => {
  if (failed) return;
  finishStartup();
  mapped = detail.status === "NORMAL";
  if (!mapped) {
    placementLost();
    return;
  }
  if (!placed) {
    scene.addState("scanning-qr");
    promptScan("Fit the Christmas tree QR inside the frame.");
  }
});
scene.addEventListener("qrpose", placeTree);
scene.addEventListener("recenter", placementLost);

function startupFailed() {
  finishStartup();
  failed = true;
  placementLost();
  promptScan("World tracking is unavailable. Allow camera and motion access in Safari or Chrome, then exit and retry.");
}

scene.addEventListener("realityready", finishStartup, { once: true });
scene.addEventListener("realityerror", startupFailed);
scene.addEventListener("camerastatuschange", ({ detail }) => {
  if (detail.status === "hasStream") finishStartup();
  if (detail.status === "failed") startupFailed();
});

function startWorldTracking() {
  try {
    XR8.XrController.configure({ disableWorldTracking: false });
    scene.setAttribute("xrweb", "disableWorldTracking: false; scale: absolute");
  } catch {
    startupFailed();
  }
}

if (window.XR8) startWorldTracking();
else window.addEventListener("xrloaded", startWorldTracking, { once: true });
setTimeout(() => {
  if (!window.XR8) startupFailed();
}, 30000);
window.addEventListener("pagehide", () => window.XR8?.stop());
