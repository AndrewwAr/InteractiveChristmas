import { prepareMusic } from "./music.js";

const welcome = document.querySelector("main");
const form = welcome.querySelector("form");
const startup = document.querySelector("#camera-startup");
let camera;

function showCamera() {
  if (camera) return;
  startup.hidden = false;
  camera = document.createElement("iframe");
  camera.title = "Christmas tree AR camera";
  camera.allow = "camera; accelerometer; gyroscope; magnetometer; xr-spatial-tracking; fullscreen";
  const options = new URLSearchParams(location.search);
  const cameraUrl = new URL(form.action);
  const lighting = options.get("lighting");
  if (["live", "baked", "color"].includes(lighting)) cameraUrl.searchParams.set("lighting", lighting);
  if (options.get("stats") === "1") cameraUrl.searchParams.set("stats", "1");
  camera.src = cameraUrl.href;
  camera.addEventListener("load", () => {
    startup.hidden = true;
    camera?.contentDocument?.querySelector(".exit")?.addEventListener("click", event => {
      event.preventDefault();
      history.back();
    });
  });
  welcome.hidden = true;
  document.body.append(camera);
  camera.focus();
}

form.addEventListener("submit", event => {
  event.preventDefault();
  prepareMusic();
  history.pushState({ camera: true }, "", "#camera");
  showCamera();
});

function restoreView() {
  if (history.state?.camera) showCamera();
  else if (camera) {
    startup.hidden = true;
    camera.remove();
    camera = null;
    welcome.hidden = false;
    form.querySelector("button").focus();
  }
}

window.addEventListener("camera-startup-mounted", () => { startup.hidden = true; });
window.addEventListener("popstate", restoreView);
restoreView();
