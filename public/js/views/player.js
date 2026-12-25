
import {
  getPlay,
  makeChoice,
  startPlay
} from "../api.js";

import {
  h,
  renderLoading,
  renderError,
  formatError,
  runBusy
} from "../ui.js";

export function renderPlayer(container, playId) {
  let currentPlay = null;
  let moving = false;

  async function load() {
    renderLoading(container, "Loading your story...");

    try {
      const play = await getPlay(playId);
      renderPlay(play);
    } catch (error) {
      showError(error);
    }
  }

  function renderPlay(play) {
    currentPlay = play;
    moving = false;

    const heading = h("h1", {
      tabIndex: -1,
      id: "current-scene-heading"
    }, play.scene.title);

    const sceneContent = h("section", {
      className: "player-scene",
      "aria-live": "polite"
    },
      h("p", { className: "muted small" },
        play.story.title
      ),
      heading,
      h("div", {
        className: "scene-body"
      }, play.scene.body)
    );

    if (play.finished) {
      sceneContent.append(
        h("h2", {}, "The end"),
        h("p", {}, "You have reached the end of this story."),
        h("div", { className: "actions" },
          h("button", {
            type: "button",
            onClick: async (event) => {
              await runBusy(event.currentTarget, async () => {
                try {
                  const nextPlay = await startPlay(play.story.id);
                  window.location.hash = `#/play/${nextPlay.id}`;
                } catch (error) {
                  showError(error);
                }
              });
            }
          }, "Play again"),
          h("a", { href: "#/" }, "Back to stories")
        )
      );
    } else {
      const choices = h("div", {
        className: "player-choices"
      });

      for (const choice of play.choices) {
        const button = h("button", {
          type: "button",
          onClick: async () => {
            await move(choice.id, choices);
          }
        }, choice.text);

        choices.append(button);
      }

      sceneContent.append(
        h("h2", {}, "What will you do?"),
        choices
      );
    }

    container.replaceChildren(
      h("p", { className: "breadcrumb" },
        h("a", { href: "#/" }, "← Back to stories")
      ),
      sceneContent
    );

    heading.focus();
  }

  async function move(choiceId, choicesContainer) {
    if (moving) return;

    moving = true;

    for (const button of choicesContainer.querySelectorAll("button")) {
      button.disabled = true;
    }

    try {
      const nextState = await makeChoice(currentPlay.id, choiceId);

      // The response contains the authoritative new game state.
      renderPlay(nextState);
    } catch (error) {
      moving = false;

      showError(error);
    }
  }

  function showError(error) {
    const message = h("pre", {
      className: "error",
      role: "alert"
    }, formatError(error));

    const reload = h("button", {
      type: "button",
      onClick: load
    }, "Reload state");

    const back = h("a", {
      href: "#/"
    }, "Back to stories");

    container.replaceChildren(
      h("section", { className: "panel" },
        h("h1", {}, "Unable to continue"),
        message,
        h("div", { className: "actions" },
          reload,
          back
        )
      )
    );
  }

  load();
}