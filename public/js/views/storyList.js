
import {
  listStories,
  createStory,
  deleteStory,
  startPlay
} from "../api.js";

import {
  h,
  renderState,
  runBusy,
  inlineMessage,
  labeledInput,
  labeledTextarea
} from "../ui.js";

export function renderStoryList(container) {
  let page = 1;
  let search = "";
  let filter = "";

  async function load() {
    return listStories({
      page,
      perPage: 10,
      ...(search ? { q: search } : {}),
      ...(filter ? { published: filter } : {})
    });
  }

  function render(result) {
    const heading = h("div", {},
      h("h1", {}, "Your stories"),
      h("p", { className: "muted" },
        "Create branching adventures and explore the stories you write."
      )
    );

    const searchInput = h("input", {
      type: "search",
      placeholder: "Search stories...",
      value: search,
      "aria-label": "Search stories"
    });

    const filterSelect = h("select", {
      "aria-label": "Filter stories",
      value: filter,
      onChange: (event) => {
        filter = event.target.value;
        page = 1;
        refresh();
      }
    },
      h("option", { value: "" }, "All stories"),
      h("option", { value: "true" }, "Published"),
      h("option", { value: "false" }, "Drafts")
    );

    const searchButton = h("button", {
      type: "button",
      onClick: () => {
        search = searchInput.value.trim();
        page = 1;
        refresh();
      }
    }, "Search");

    searchInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        search = searchInput.value.trim();
        page = 1;
        refresh();
      }
    });

    const searchPanel = h("section", {
      className: "panel"
    },
      h("h2", {}, "Find a story"),
      h("div", { className: "filter-row" },
        h("div", {}, searchInput),
        h("div", {}, filterSelect),
        searchButton
      )
    );

    const cards = result.data.map((story) => {
      const playButton = h("button", {
        type: "button",
        disabled: !story.published,
        title: story.published ? "Play story" : "Publish first",
        onClick: async (event) => {
          await runBusy(event.currentTarget, async () => {
            try {
              const play = await startPlay(story.id);
              window.location.hash = `#/play/${play.id}`;
            } catch (error) {
              window.alert(error.message);
            }
          });
        }
      }, story.published ? "Play" : "Publish first");

      const editLink = h("a", {
        href: `#/stories/${story.id}`
      }, "Edit");

      const deleteButton = h("button", {
        type: "button",
        className: "danger",
        onClick: async (event) => {
          if (!window.confirm(`Delete "${story.title}" and all its scenes?`)) {
            return;
          }

          await runBusy(event.currentTarget, async () => {
            try {
              await deleteStory(story.id);
              refresh();
            } catch (error) {
              window.alert(error.message);
            }
          });
        }
      }, "Delete");

      return h("article", {
        className: "story-card"
      },
        h("div", { className: "story-header" },
          h("h2", {}, story.title),
          h("span", {
            className: `badge ${story.published ? "published" : "draft"}`
          }, story.published ? "Published" : "Draft")
        ),
        h("p", {}, story.summary || "No summary yet."),
        h("p", { className: "muted small" },
          `${story.sceneCount} scenes`
        ),
        h("div", { className: "actions" },
          playButton,
          editLink,
          deleteButton
        )
      );
    });

    const list = h("section", {},
      h("h2", {}, "Stories"),
      ...(cards.length
        ? cards
        : [h("p", { className: "empty-state" }, "No stories found.")])
    );

    const previous = h("button", {
      className: "secondary",
      type: "button",
      disabled: page <= 1,
      onClick: () => {
        page -= 1;
        refresh();
      }
    }, "Previous");

    const next = h("button", {
      className: "secondary",
      type: "button",
      disabled: page >= result.totalPages,
      onClick: () => {
        page += 1;
        refresh();
      }
    }, "Next");

    const pagination = h("div", {
      className: "pagination"
    },
      previous,
      h("span", {}, `Page ${page} of ${Math.max(1, result.totalPages)}`),
      next
    );

    const titleField = labeledInput("Story title", "title");
    const summaryField = labeledTextarea("Summary", "summary");
    const feedback = h("div", {});

    const createForm = h("form", {
      className: "form-grid",
      onSubmit: async (event) => {
        event.preventDefault();

        const submit = createForm.querySelector("button[type=submit]");

        await runBusy(submit, async () => {
          try {
            const story = await createStory({
              title: titleField.input.value,
              summary: summaryField.textarea.value
            });

            window.location.hash = `#/stories/${story.id}`;
          } catch (error) {
            inlineMessage(feedback, error.message);
          }
        });
      }
    },
      titleField.wrapper,
      summaryField.wrapper,
      h("button", {
        type: "submit"
      }, "Create story"),
      feedback
    );

    const createPanel = h("section", {
      className: "panel"
    },
      h("h2", {}, "Create a story"),
      createForm
    );

    container.replaceChildren(
      heading,
      searchPanel,
      createPanel,
      list,
      pagination
    );
  }

  function refresh() {
    renderState(container, load, render);
  }

  refresh();
}