import "../christmas-tree/music.js";
import { stations } from "./stations.js";

const station = document.body.dataset.station;
if (station) {
  document.querySelector("h1").textContent = stations[station];
  document.title = stations[station] + " | Sydney Nativity";
  document.querySelector("#scene").textContent = "This AR experience is in preparation.";
} else {
  const list = document.querySelector("#stations");
  for (const [slug, title] of Object.entries(stations)) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.href = "./" + slug + "/";
    link.textContent = title;
    item.append(link);
    list.append(item);
  }
}
