const guide = document.querySelector("#guide");
const statusLine = document.querySelector("#status");
const scene = document.querySelector("a-scene");
const target = document.querySelector("#target");
let mapped = false;
let placed = false;
let failed = false;

function promptScan(message) {
  guide.hidden = false;
  statusLine.textContent = message;
}

function placementLost() {
  placed = false;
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
  anchor.scale.setScalar(detail.scale * detail.scaledWidth);
  anchor.visible = true;
  placed = true;
  scene.removeState("scanning-qr");
  guide.hidden = true;
  target.emit("targetFound");
}

scene.addEventListener("xrtrackingstatus", ({ detail }) => {
  if (failed) return;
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
scene.addEventListener("xrimagefound", placeTree);
scene.addEventListener("xrimageupdated", placeTree);
scene.addEventListener("qrpose", placeTree);
scene.addEventListener("recenter", placementLost);

function startupFailed() {
  failed = true;
  scene.removeState("scanning-qr");
  promptScan("World tracking is unavailable. Allow camera and motion access in Safari or Chrome, then exit and retry.");
}

scene.addEventListener("realityerror", startupFailed);
scene.addEventListener("camerastatuschange", ({ detail }) => {
  if (detail.status === "failed") startupFailed();
});

function startWorldTracking() {
  try {
    XR8.XrController.configure({
      disableWorldTracking: false,
      imageTargetData: [{
        name: "tree-qr",
        type: "PLANAR",
        imagePath: new URL("../assets/christmas-tree/tree-qr-luminance.png", location.href).href,
        properties: {
          left: 0, top: 0, width: 480, height: 640,
          originalWidth: 480, originalHeight: 640, isRotated: false,
        },
      }],
    });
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
