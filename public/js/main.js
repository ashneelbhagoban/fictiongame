
import { h } from "./ui.js";
import { renderStoryList } from "./views/storyList.js";
import { renderStoryEditor } from "./views/storyEditor.js";
import { renderSceneEditor } from "./views/sceneEditor.js";
import { renderPlayer } from "./views/player.js";

const root = document.querySelector("#app");

function pageNotFound() {
  root.replaceChildren(
    h("section", { className: "panel" },
      h("h1", {}, "Page not found"),
      h("p", {}, "The page you requested does not exist."),
      h("a", { href: "#/" }, "Return to stories")
    )
  );
}

function render() {
  const hash = window.location.hash || "#/";

  if (hash === "#/" || hash === "#") {
    renderStoryList(root);
    return;
  }

  const storyMatch = hash.match(/^#\/stories\/([^/]+)$/);

  if (storyMatch) {
    renderStoryEditor(root, storyMatch[1]);
    return;
  }

  const sceneMatch = hash.match(/^#\/scenes\/([^/]+)$/);

  if (sceneMatch) {
    renderSceneEditor(root, sceneMatch[1]);
    return;
  }

  const playMatch = hash.match(/^#\/play\/([^/]+)$/);

  if (playMatch) {
    renderPlayer(root, playMatch[1]);
    return;
  }

  pageNotFound();
}

window.addEventListener("hashchange", render);
window.addEventListener("DOMContentLoaded", render);

render();