import { prepareMusic } from "./music.js";

const welcome = document.querySelector("main");
const form = welcome.querySelector("form");
let camera;

function showCamera() {
  if (camera) return;
  camera = document.createElement("iframe");
  camera.title = "Christmas tree AR camera";
  camera.allow = "camera; accelerometer; gyroscope; magnetometer; xr-spatial-tracking; fullscreen";
  camera.src = form.action;
  camera.addEventListener("load", () => {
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
    camera.remove();
    camera = null;
    welcome.hidden = false;
    form.querySelector("button").focus();
  }
}

window.addEventListener("popstate", restoreView);
restoreView();
