
import {
  getScene,
  getStory,
  patchScene,
  deleteScene
} from "../api.js";

import {
  h,
  renderState,
  runBusy,
  inlineMessage,
  labeledInput,
  labeledTextarea
} from "../ui.js";

import { renderChoiceEditor } from "./choiceEditor.js";

export function renderSceneEditor(container, sceneId) {
  async function load() {
    const scene = await getScene(sceneId);
    const story = await getStory(scene.storyId);

    return { scene, story };
  }

  function render({ scene, story }) {
    const titleField = labeledInput(
      "Scene title",
      "title",
      "text",
      scene.title
    );

    const bodyField = labeledTextarea(
      "Scene text",
      "body",
      scene.body
    );

    const endingInput = h("input", {
      type: "checkbox",
      id: `scene-ending-${scene.id}`,
      checked: scene.isEnding
    });

    const endingLabel = h("label", {
      htmlFor: `scene-ending-${scene.id}`
    }, "This scene is an ending");

    const feedback = h("div", {});

    const saveForm = h("form", {
      className: "form-grid",
      onSubmit: async (event) => {
        event.preventDefault();

        const button = saveForm.querySelector("button[type=submit]");

        await runBusy(button, async () => {
          try {
            await patchScene(scene.id, {
              title: titleField.input.value,
              body: bodyField.textarea.value,
              isEnding: endingInput.checked
            });

            inlineMessage(feedback, "Scene saved.", "success");
            refresh();
          } catch (error) {
            inlineMessage(feedback, error.message);
          }
        });
      }
    },
      titleField.wrapper,
      bodyField.wrapper,
      h("div", { className: "checkbox-row" },
        endingInput,
        endingLabel
      ),
      h("button", { type: "submit" }, "Save scene"),
      feedback
    );

    const removeButton = h("button", {
      type: "button",
      className: "danger",
      onClick: async (event) => {
        const message =
          `Delete "${scene.title}"?\n\n` +
          `${scene.incomingCount} incoming choice(s) will also be deleted.`;

        if (!window.confirm(message)) return;

        await runBusy(event.currentTarget, async () => {
          try {
            await deleteScene(scene.id);
            window.location.hash = `#/stories/${story.id}`;
          } catch (error) {
            inlineMessage(feedback, error.message);
          }
        });
      }
    }, "Delete scene");

    const choiceContainer = h("section", {
      className: "panel"
    });

    container.replaceChildren(
      h("p", { className: "breadcrumb" },
        h("a", {
          href: `#/stories/${story.id}`
        }, `← Back to ${story.title}`)
      ),
      h("h1", {}, scene.title),
      ...(scene.isStart
        ? [
            h("p", {
              className: "badge published"
            }, "Start scene")
          ]
        : []),
      h("section", { className: "panel" },
        h("h2", {}, "Scene settings"),
        saveForm,
        h("div", { className: "actions" }, removeButton)
      ),
      choiceContainer
    );

    renderChoiceEditor(
      choiceContainer,
      scene,
      story.scenes,
      refresh
    );
  }

  function refresh() {
    renderState(container, load, render);
  }

  refresh();
}