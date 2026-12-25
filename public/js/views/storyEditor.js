
import {
  getStory,
  patchStory,
  createScene,
  publishStory,
  deleteStory
} from "../api.js";

import {
  h,
  renderState,
  runBusy,
  inlineMessage,
  formatError,
  labeledInput,
  labeledTextarea
} from "../ui.js";

function safePublishError(error) {
  return error?.details && error.status === 409;
}

function publicationPanel(details) {
  const children = [
    h("h2", {}, "This story cannot be published")
  ];

  if (details.missingStart) {
    children.push(
      h("p", { className: "error" }, "The story has no start scene.")
    );
  }

  if (details.unreachable?.length) {
    children.push(h("h3", {}, "Unreachable scenes"));

    for (const scene of details.unreachable) {
      children.push(
        h("p", {},
          h("a", {
            href: `#/scenes/${scene.id}`
          }, scene.title)
        )
      );
    }
  }

  if (details.deadEnds?.length) {
    children.push(h("h3", {}, "Dead-end scenes"));

    for (const scene of details.deadEnds) {
      children.push(
        h("p", {},
          h("a", {
            href: `#/scenes/${scene.id}`
          }, scene.title)
        )
      );
    }
  }

  return h("section", {
    className: "warning-panel",
    role: "alert"
  }, ...children);
}

export function renderStoryEditor(container, storyId) {
  async function load() {
    return getStory(storyId);
  }

  function render(story) {
    const titleField = labeledInput(
      "Story title",
      "title",
      "text",
      story.title
    );

    const summaryField = labeledTextarea(
      "Summary",
      "summary",
      story.summary
    );

    const feedback = h("div", {});

    const startSelect = h("select", {
      name: "startSceneId"
    },
      h("option", { value: "" }, "No start scene"),
      ...story.scenes.map((scene) =>
        h("option", {
          value: scene.id,
          selected: scene.id === story.startSceneId
        }, scene.title)
      )
    );

    const startLabel = h("label", {}, "Start scene");

    const saveForm = h("form", {
      className: "form-grid",
      onSubmit: async (event) => {
        event.preventDefault();

        const button = saveForm.querySelector("button[type=submit]");

        await runBusy(button, async () => {
          try {
            const rawStart = startSelect.value;

            await patchStory(story.id, {
              title: titleField.input.value,
              summary: summaryField.textarea.value,
              startSceneId: rawStart ? Number(rawStart) : null
            });

            inlineMessage(
              feedback,
              "Story saved. Structural changes may require republishing.",
              "success"
            );

            refresh();
          } catch (error) {
            inlineMessage(feedback, error.message);
          }
        });
      }
    },
      titleField.wrapper,
      summaryField.wrapper,
      h("div", {},
        startLabel,
        startSelect
      ),
      h("button", { type: "submit" }, "Save story"),
      feedback
    );

    const scenes = story.scenes.map((scene) =>
      h("article", { className: "scene-card" },
        h("div", { className: "scene-header" },
          h("h3", {}, scene.title),
          ...(scene.isEnding
            ? [h("span", { className: "badge ending" }, "Ending")]
            : [])
        ),
        h("p", { className: "muted small" },
          `${scene.choiceCount} outgoing choices`
        ),
        h("a", {
          href: `#/scenes/${scene.id}`
        }, "Edit scene")
      )
    );

    const newTitle = labeledInput("Scene title", "scene-title");
    const newBody = labeledTextarea("Scene text", "scene-body");

    const endingInput = h("input", {
      type: "checkbox",
      id: `ending-${story.id}`
    });

    const endingLabel = h("label", {
      htmlFor: `ending-${story.id}`
    }, "This is an ending");

    const addFeedback = h("div", {});

    const addForm = h("form", {
      className: "form-grid",
      onSubmit: async (event) => {
        event.preventDefault();

        const button = addForm.querySelector("button[type=submit]");

        await runBusy(button, async () => {
          try {
            await createScene(story.id, {
              title: newTitle.input.value,
              body: newBody.textarea.value,
              isEnding: endingInput.checked
            });

            inlineMessage(addFeedback, "Scene created.", "success");
            refresh();
          } catch (error) {
            inlineMessage(addFeedback, error.message);
          }
        });
      }
    },
      newTitle.wrapper,
      newBody.wrapper,
      h("div", { className: "checkbox-row" },
        endingInput,
        endingLabel
      ),
      h("button", { type: "submit" }, "Add scene"),
      addFeedback
    );

    const publishFeedback = h("div", {});

    const publishButton = h("button", {
      type: "button",
      onClick: async (event) => {
        await runBusy(event.currentTarget, async () => {
          try {
            await publishStory(story.id);
            refresh();
          } catch (error) {
            if (safePublishError(error)) {
              publishFeedback.replaceChildren(
                publicationPanel(error.details)
              );
            } else {
              inlineMessage(publishFeedback, formatError(error));
            }
          }
        });
      }
    }, "Publish story");

    const unpublishButton = h("button", {
      type: "button",
      className: "secondary",
      onClick: async (event) => {
        await runBusy(event.currentTarget, async () => {
          try {
            await patchStory(story.id, {
              published: false
            });

            refresh();
          } catch (error) {
            inlineMessage(publishFeedback, error.message);
          }
        });
      }
    }, "Unpublish");

    const deleteButton = h("button", {
      type: "button",
      className: "danger",
      onClick: async (event) => {
        if (!window.confirm("Delete this story and all its content?")) {
          return;
        }

        await runBusy(event.currentTarget, async () => {
          try {
            await deleteStory(story.id);
            window.location.hash = "#/";
          } catch (error) {
            inlineMessage(publishFeedback, error.message);
          }
        });
      }
    }, "Delete story");

    container.replaceChildren(
      h("p", { className: "breadcrumb" },
        h("a", { href: "#/" }, "← Back to stories")
      ),
      h("div", {},
        h("h1", {}, story.title),
        h("span", {
          className: `badge ${story.published ? "published" : "draft"}`
        }, story.published ? "Published" : "Draft")
      ),
      h("section", { className: "panel" },
        h("h2", {}, "Story settings"),
        saveForm
      ),
      h("section", {},
        h("h2", {}, `Scenes (${story.scenes.length})`),
        ...(scenes.length
          ? scenes
          : [h("p", { className: "empty-state" }, "No scenes yet.")])
      ),
      h("section", { className: "panel" },
        h("h2", {}, "Add a scene"),
        addForm
      ),
      h("section", { className: "panel" },
        h("h2", {}, "Publication"),
        h("div", { className: "actions" },
          publishButton,
          ...(story.published ? [unpublishButton] : []),
          deleteButton
        ),
        publishFeedback
      )
    );
  }

  function refresh() {
    renderState(container, load, render);
  }

  refresh();
}