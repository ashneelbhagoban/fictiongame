
import { ApiError } from "./api.js";

export function h(tag, props = {}, ...children) {
  const element = document.createElement(tag);

  if (props && typeof props === "object") {
    for (const [key, value] of Object.entries(props)) {
      if (
        value === undefined ||
        value === null ||
        key === "children"
      ) {
        continue;
      }

      if (key === "className") {
        element.className = value;
      } else if (key === "text") {
        element.textContent = String(value);
      } else if (key.startsWith("on") && typeof value === "function") {
        element.addEventListener(
          key.slice(2).toLowerCase(),
          value
        );
      } else if (key === "checked" || key === "disabled" || key === "required") {
        element[key] = Boolean(value);
      } else if (key === "value") {
        element.value = value;
      } else if (key === "dataset") {
        Object.assign(element.dataset, value);
      } else {
        element.setAttribute(key, String(value));
      }
    }
  }

  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) {
      continue;
    }

    if (child instanceof Node) {
      element.append(child);
    } else {
      element.append(document.createTextNode(String(child)));
    }
  }

  return element;
}

export function formatError(error) {
  if (!(error instanceof ApiError)) {
    return error?.message || "An unexpected error occurred";
  }

  const lines = [error.message];

  if (error.details) {
    const details = error.details;

    if (details.missingStart) {
      lines.push("Missing start scene.");
    }

    if (details.unreachable?.length) {
      lines.push("Unreachable scenes:");

      for (const scene of details.unreachable) {
        lines.push(`- ${scene.title} (scene ${scene.id})`);
      }
    }

    if (details.deadEnds?.length) {
      lines.push("Dead-end scenes:");

      for (const scene of details.deadEnds) {
        lines.push(`- ${scene.title} (scene ${scene.id})`);
      }
    }

    for (const [key, value] of Object.entries(details)) {
      if (
        key === "missingStart" ||
        key === "unreachable" ||
        key === "deadEnds"
      ) {
        continue;
      }

      lines.push(`${key}: ${String(value)}`);
    }

    if (Array.isArray(details)) {
      for (const item of details) {
        lines.push(
          typeof item === "object"
            ? JSON.stringify(item)
            : String(item)
        );
      }
    }
  }

  return lines.join("\n");
}

export function renderLoading(container, text = "Loading...") {
  container.replaceChildren(
    h("p", {
      className: "loading",
      role: "status"
    }, text)
  );
}

export function renderError(container, error, retryFn) {
  const message = h("pre", {
    className: "error",
    role: "alert"
  }, formatError(error));

  const children = [message];

  if (retryFn) {
    children.push(
      h("button", {
        type: "button",
        onClick: retryFn
      }, "Retry")
    );
  }

  container.replaceChildren(
    h("section", { className: "panel" }, ...children)
  );
}

export async function renderState(container, loadFn, renderFn) {
  renderLoading(container);

  try {
    const result = await loadFn();

    if (!container.isConnected) return;

    renderFn(result);
  } catch (error) {
    if (!container.isConnected) return;

    renderError(container, error, () => {
      renderState(container, loadFn, renderFn);
    });
  }
}

export async function runBusy(button, asyncFn) {
  if (button.disabled) return;

  button.disabled = true;

  try {
    return await asyncFn();
  } finally {
    button.disabled = false;
  }
}

export function inlineMessage(container, message, type = "error") {
  const className = type === "success" ? "success" : "error";
  const role = type === "success" ? "status" : "alert";

  const element = h("p", {
    className,
    role
  }, message);

  container.replaceChildren(element);
}

export function labeledInput(labelText, name, type = "text", value = "") {
  const id = `field-${name}-${Math.random().toString(36).slice(2, 8)}`;

  const input = h("input", {
    id,
    name,
    type,
    value
  });

  const label = h("label", {
    htmlFor: id
  }, labelText);

  return {
    input,
    label,
    wrapper: h("div", {}, label, input)
  };
}

export function labeledTextarea(labelText, name, value = "") {
  const id = `field-${name}-${Math.random().toString(36).slice(2, 8)}`;

  const textarea = h("textarea", {
    id,
    name
  });

  textarea.value = value;

  const label = h("label", {
    htmlFor: id
  }, labelText);

  return {
    textarea,
    label,
    wrapper: h("div", {}, label, textarea)
  };
}

export function option(value, text) {
  return h("option", { value }, text);
}