function beautifyHTML(htmlString) {
    let html = htmlString.replace(/>\s+</g, "><").trim();
    let formatted = "";
    let indent = "";
    const tab = "    ";

    let parts = html.split(/(<\/?[^>]+>)/g);

    parts.forEach(function (part) {
        if (!part.trim()) {
            return;
        }

        if (part.startsWith("</")) {
            indent = indent.substring(tab.length);
            formatted += indent + part + "\n";
        } else if (
            part.startsWith("<") &&
            !part.endsWith("/>") &&
            !part.startsWith("<!") &&
            !/^<(br|hr|img|input|meta|link)\b/i.test(part)
        ) {
            formatted += indent + part + "\n";
            indent += tab;
        } else {
            formatted += indent + part + "\n";
        }
    });

    return formatted.trim();
}




function abDebuggerStyle() {
  const style = `.ab-debugger pre {
        position: relative;
    }`;

  if (typeof headStyle !== "function") {
    return;
  }
  headStyle("ab-debugger", style);
}

function parseBoolean(value) {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    return value.trim().toLowerCase() === "true";
  }
  return Boolean(value);
}

// ── Configuración ────────────────────────────────────────────────
const CODE_FROM_SELECTOR = "[data-code-from]";
const PROCESSED_ATTR = "data-code-from-processed";

const CLASSES = {
  pre: ["bg-arg-negro", "text-miarg-celeste-claro"],
  details: [
    "js-details",
    "ar-details",
    "caret-small",
    "caret-dark",
    "details-borderless",
    "details-cozy"
  ],
  summary: ["ar-details__title"],
  icon: ["fa", "fa-code", "fa-1x"],
  content: ["ar-details__content", "small"],
  container: ["details-container", "details-container-round", "ab-debugger"]
};

const STYLES = {
  pre: { borderRadius: "6px", border: "none" },
  details: { display: "block", color: "#333" },
  summary: { fontSize: "smaller" },
  icon: { marginRight: ".5em", color: "#6A1B99" },
  container: { margin: "1em auto" }
};

// ── Utilidades ───────────────────────────────────────────────────
const toBoolean = (value, fallback = true) => {
  if (typeof value === "boolean") {
    return value;
  }

  if (value == null || value === "") {
    return fallback;
  }

  return !["false", "0", "no", "off"].includes(
    String(value).trim().toLowerCase()
  );
};

const formatHTML = (html) => {
  try {
    if (typeof beautifyHTML === "function") {
      return beautifyHTML(html);
    }
    return html.trim();
  } catch {
    return html.trim();
  }
};



const createEl = (
    tag,
    { classes = [], styles = {}, attrs = {}, text } = {}
) => {
    const el = document.createElement(tag);

    if (classes.length) {
        el.classList.add(...classes);
    }

    Object.assign(el.style, styles);

    for (const [key, val] of Object.entries(attrs)) {
        el.setAttribute(key, val);
    }

    if (text != null) {
        el.textContent = text;
    }

    return el;
};


// ── Lógica ───────────────────────────────────────────────────────
const buildCodeText = (sourceElement, outer) => {
    const content = formatHTML(sourceElement.innerHTML);

    if (!outer) {
        return content;
    }

    const tag = sourceElement.tagName.toLowerCase();
    return `<${tag}>\n// start ${tag}\n${content}\n// end ${tag}\n</${tag}>`;
};

const buildDebugger = (title, codeText) => {
    const container = createEl("div", {
        classes: CLASSES.container,
        styles: STYLES.container
    });
    const details = createEl("details", {
        classes: CLASSES.details,
        styles: STYLES.details
    });
    const summary = createEl("summary", {
        classes: CLASSES.summary,
        styles: STYLES.summary,
        text: title
    });
    const icon = createEl("i", {
        classes: CLASSES.icon,
        styles: STYLES.icon,
        attrs: { "aria-hidden": "true" }
    });
    const content = createEl("div", { classes: CLASSES.content });
    const pre = createEl("pre", {
        classes: CLASSES.pre,
        styles: STYLES.pre,
        text: codeText
    });

    summary.prepend(icon);
    content.append(pre);
    details.append(summary, content);
    container.append(details);

    return container;
};

/**
 * Fase de lectura: valida y prepara el código sin tocar el DOM.
 * Devuelve null si el elemento no es válido.
 */
const prepareItem = (element) => {
    if (
        !(element instanceof HTMLElement) ||
        element.hasAttribute(PROCESSED_ATTR)
    ) {
        return null;
    }

    const { codeFrom, title = "Código", outerElement } = element.dataset;
    const id = codeFrom?.trim();

    if (!id) {
        console.warn("[codeFrom] data-code-from vacío:", element);
        return null;
    }

    const source = document.getElementById(id);

    if (!source) {
        console.warn(`[codeFrom] No existe un elemento con id="${id}"`);
        return null;
    }

    if (source === element || source.contains(element)) {
        console.warn(
            `[codeFrom] El destino está dentro de "#${id}"; se omite para evitar recursión.`
        );
        return null;
    }

    return {
        element,
        node: buildDebugger(
            title.trim() || "Código",
            buildCodeText(source, toBoolean(outerElement))
        )
    };
};




const codeFrom = (context = document) => {
    if (!context || typeof context.querySelectorAll !== "function") {
        console.warn("[codeFrom] Contexto inválido:", context);
        return;
    }

    const targets = context.querySelectorAll(CODE_FROM_SELECTOR);

    if (!targets.length) {
        return;
    }

    const items = [];

    for (const el of targets) {
        try {
            const item = prepareItem(el);

            if (item) {
                items.push(item);
            }
        } catch (err) {
            console.error("[codeFrom] Error procesando", el, err);
        }
    }

    if (!items.length) {
        return;
    }

    for (const { element, node } of items) {
        element.append(node);
        element.setAttribute(PROCESSED_ATTR, "");
    }

    if (typeof abDebuggerStyle === "function") {
        abDebuggerStyle();
    }
};

/**
 * Inicializa el script
 */
// document.addEventListener("DOMContentLoaded", codeFrom(document));
