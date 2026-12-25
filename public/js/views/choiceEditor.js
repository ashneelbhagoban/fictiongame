
import {
  createChoice,
  patchChoice,
  deleteChoice
} from "../api.js";

import {
  h,
  runBusy,
  inlineMessage
} from "../ui.js";

function targetSelect(scenes, selectedId, name) {
  return h("select", {
    name,
    value: String(selectedId)
  },
    ...scenes.map((scene) =>
      h("option", {
        value: scene.id,
        selected: scene.id === selectedId
      }, scene.title)
    )
  );
}

export function renderChoiceEditor(container, scene, scenes, onChange) {
  const choiceRows = scene.choices.map((choice) => {
    const feedback = h("div", {});

    const textInput = h("input", {
      type: "text",
      value: choice.text,
      required: true,
      maxLength: 200,
      "aria-label": "Choice text"
    });

    const target = targetSelect(
      scenes,
      choice.toSceneId,
      `target-${choice.id}`
    );

    const saveButton = h("button", {
      type: "button",
      onClick: async (event) => {
        await runBusy(event.currentTarget, async () => {
          try {
            await patchChoice(choice.id, {
              text: textInput.value,
              toSceneId: Number(target.value)
            });

            inlineMessage(feedback, "Choice saved.", "success");
            onChange();
          } catch (error) {
            inlineMessage(feedback, error.message);
          }
        });
      }
    }, "Save");

    const removeButton = h("button", {
      type: "button",
      className: "danger",
      onClick: async (event) => {
        if (!window.confirm("Delete this choice?")) return;

        await runBusy(event.currentTarget, async () => {
          try {
            await deleteChoice(choice.id);
            onChange();
          } catch (error) {
            inlineMessage(feedback, error.message);
          }
        });
      }
    }, "Delete");

    return h("article", {
      className: "choice-row"
    },
      h("div", { className: "choice-form form-grid" },
        h("div", {},
          h("label", {}, "Choice text"),
          textInput
        ),
        h("div", {},
          h("label", {}, "Destination"),
          target
        ),
        h("p", { className: "muted small" },
          `Currently leads to: ${choice.toTitle}`
        ),
        h("div", { className: "actions" },
          saveButton,
          removeButton
        ),
        feedback
      )
    );
  });

  const newText = h("input", {
    type: "text",
    maxLength: 200,
    required: true,
    "aria-label": "New choice text"
  });

  const newTarget = targetSelect(
    scenes,
    scenes.find((item) => item.id !== scene.id)?.id ?? scenes[0]?.id,
    "new-target"
  );

  const addFeedback = h("div", {});

  const addForm = h("form", {
    className: "form-grid",
    onSubmit: async (event) => {
      event.preventDefault();

      const button = addForm.querySelector("button[type=submit]");

      await runBusy(button, async () => {
        try {
          await createChoice(scene.id, {
            text: newText.value,
            toSceneId: Number(newTarget.value)
          });

          inlineMessage(addFeedback, "Choice added.", "success");
          onChange();
        } catch (error) {
          inlineMessage(addFeedback, error.message);
        }
      });
    }
  },
    h("div", {},
      h("label", {}, "Choice text"),
      newText
    ),
    h("div", {},
      h("label", {}, "Destination scene"),
      newTarget
    ),
    h("button", { type: "submit" }, "Add choice"),
    addFeedback
  );

  container.replaceChildren(
    h("h2", {}, `Choices (${scene.choices.length})`),
    ...(choiceRows.length
      ? choiceRows
      : [h("p", { className: "empty-state" }, "No choices yet.")]),
    h("section", { className: "panel" },
      h("h3", {}, "Add a choice"),
      addForm
    )
  );
}