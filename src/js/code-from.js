/**
 * Formatea una cadena HTML añadiendo saltos de línea y sangría según
 * la jerarquía de etiquetas.
 *
 * @param {string} htmlString - Cadena HTML sin formatear.
 * @param {Object} [options={}] - Opciones de formato.
 * @param {string} [options.indent="    "] - Cadena usada para cada nivel
 *   de sangría (por ejemplo, "  " o "\t").
 * @returns {string} HTML formateado.
 * @throws {TypeError} Si `htmlString` no es una cadena.
 * @throws {TypeError} Si `options.indent` no es una cadena.
 *
 * @example
 * beautifyHTML("<div><p>Hola</p></div>");
 * // "<div>\n    <p>\n        Hola\n    </p>\n</div>"
 */
function beautifyHTML(htmlString, { indent: tab = "    " } = {}) {
    if (typeof htmlString !== "string") {
        throw new TypeError(
            "beautifyHTML: el argumento debe ser una cadena, " +
            `se recibió ${typeof htmlString}.`
        );
    }

    if (typeof tab !== "string") {
        throw new TypeError(
            "beautifyHTML: options.indent debe ser una cadena."
        );
    }

    const VOID_TAGS = /^<(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)\b/i;
    const CLOSING = /^<\//;
    const COMMENT = /^<!/;
    const SELF_CLOSING = /\/>$/;

    const html = htmlString.replace(/>\s+</g, "><").trim();
    const parts = html.split(/(<[^>]+>)/g).filter((part) => part.trim());

    let level = 0;
    const lines = [];

    for (const part of parts) {
        const isTag = part.startsWith("<");

        if (!isTag) {
            lines.push(tab.repeat(level) + part.trim());
            continue;
        }

        if (CLOSING.test(part)) {
            level = Math.max(0, level - 1);
            lines.push(tab.repeat(level) + part);
        } else if (
            COMMENT.test(part) ||
            SELF_CLOSING.test(part) ||
            VOID_TAGS.test(part)
        ) {
            lines.push(tab.repeat(level) + part);
        } else {
            lines.push(tab.repeat(level) + part);
            level++;
        }
    }

    return lines.join("\n");
}


/**
 * Toma el HTML de un elemento fuente, identificado por su id, y lo muestra
 * como código en un bloque desplegable. Se aplica a los elementos con el
 * atributo `data-code-from`.
 *
 * @example
 * <div id="ejemplo"><p>Hola</p></div>
 * <div data-code-from="ejemplo" data-title="Ver código"></div>
 */
class CodeFrom {
    /**
     * Clases CSS agrupadas por parte del componente.
     * @type {Record<string, string[]>}
     */
    CLASSES = {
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

    /**
     * Estilos inline agrupados por parte del componente.
     * @type {Record<string, Partial<CSSStyleDeclaration>>}
     */
    STYLES = {
        pre: { borderRadius: "6px", border: "none" },
        details: { display: "block", color: "#333" },
        summary: { fontSize: "smaller" },
        icon: { marginRight: ".5em", color: "#6A1B99" },
        container: { margin: "1em auto" }
    };


    /**
     * Crea una instancia de CodeFrom.
     *
     * @param {Document|HTMLElement} [context=document] - Contexto de búsqueda.
     */
    constructor(context = document) {
        /** @type {Document|HTMLElement} */
        this.context = context;

        /** @type {string} Atributo que marca los elementos ya procesados. */
        this.processedAttr = "data-code-from-processed";

        /** @type {string} Selector de los elementos que disparan el componente. */
        this.selector = "[data-code-from]";
    }


    /**
     * Registra el estilo CSS del depurador mediante la función global
     * `headStyle`, si está disponible.
     *
     * @returns {void}
     */
    abDebuggerStyle = () => {
        const style = `.ab-debugger pre {
            position: relative;
        }`;

        if (typeof headStyle !== "function") {
            return;
        }
        headStyle("ab-debugger", style);
    }

    /**
     * Convierte un valor a booleano. Las cadenas se comparan sin distinguir
     * mayúsculas ni espacios; cualquier valor distinto de "true" es false.
     *
     * @param {*} value - Valor a convertir.
     * @returns {boolean} `true` solo si el valor representa verdadero.
     */
    parseBoolean = (value) => {
        if (typeof value === "boolean") return value;
        if (typeof value === "string") {
            return value.trim().toLowerCase() === "true";
        }
        return Boolean(value);
    }

    /**
     * Convierte un valor a booleano. Las cadenas "false", "0", "no" y "off"
     * se interpretan como falso. Si el valor está vacío o no está definido,
     * se devuelve `fallback`.
     *
     * @param {*} value - Valor a convertir (p. ej. un atributo de `dataset`).
     * @param {boolean} [fallback=true] - Valor si `value` es nulo o vacío.
     * @returns {boolean}
     */
    toBoolean = (value, fallback = true) => {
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


    /**
     * Formatea HTML con `beautifyHTML` si está disponible. Si no lo está,
     * o si ocurre un error, devuelve el HTML sin espacios sobrantes.
     *
     * @param {string} html - HTML a formatear.
     * @returns {string} HTML formateado o recortado.
     */
    formatHTML = (html) => {
        try {
            if (typeof beautifyHTML === "function") {
                return beautifyHTML(html);
            }
            return html.trim();
        } catch {
            return html.trim();
        }
    };


    /**
     * Crea un elemento del DOM con clases, estilos, atributos y texto opcionales.
     *
     * @param {string} tag - Nombre de la etiqueta a crear (p. ej. "div").
     * @param {Object} [options={}] - Opciones del elemento.
     * @param {string[]} [options.classes=[]] - Clases CSS a añadir.
     * @param {Partial<CSSStyleDeclaration>} [options.styles={}] - Estilos.
     * @param {Record<string, string>} [options.attrs={}] - Atributos HTML.
     * @param {string} [options.text] - Contenido de texto plano.
     * @returns {HTMLElement} Elemento creado.
     */
    createEl = (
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


    /**
     * Genera el texto de código a partir del HTML interno de un elemento.
     *
     * @param {HTMLElement} sourceElement - Elemento fuente cuyo HTML se mostrará.
     * @param {boolean} outer - Si es `true`, incluye la etiqueta del
     *   elemento y comentarios de inicio y fin.
     * @returns {string} Código HTML formateado listo para mostrar.
     */
    buildCodeText = (sourceElement, outer) => {
        const content = this.formatHTML(sourceElement.innerHTML);

        if (!outer) {
            return content;
        }

        const tag = sourceElement.tagName.toLowerCase();
        const start = `// start ${tag}`;
        const end = `// end ${tag}`;

        return `<${tag}>\n${start}\n${content}\n${end}\n</${tag}>`;
    };


    /**
     * Construye el bloque desplegable (`<details>`) que muestra el código.
     *
     * @param {string} title - Texto del encabezado del desplegable.
     * @param {string} codeText - Código a mostrar dentro del bloque `<pre>`.
     * @returns {HTMLDivElement} Contenedor con la estructura del depurador.
     */
    buildDebugger = (title, codeText, options={}) => {
        const { initialState = false } = options;   
console.log("initialState", initialState);
        const container = this.createEl("div", {
            classes: this.CLASSES.container,
            styles: this.STYLES.container
        });
        const details = this.createEl("details", {
            classes: this.CLASSES.details,
            styles: this.STYLES.details,
            attrs: (initialState && initialState.toLowerCase() === "open") ? { open: initialState } : {}
        });
        const summary = this.createEl("summary", {
            classes: this.CLASSES.summary,
            styles: this.STYLES.summary,
            text: title
        });
        const icon = this.createEl("i", {
            classes: this.CLASSES.icon,
            styles: this.STYLES.icon,
            attrs: { "aria-hidden": "true" }
        });
        const content = this.createEl("div", {
            classes: this.CLASSES.content
        });
        const pre = this.createEl("pre", {
            classes: this.CLASSES.pre,
            styles: this.STYLES.pre,
            text: codeText
        });

        summary.prepend(icon);
        content.append(pre);
        details.append(summary, content);
        container.append(details);

        return container;
    };


    /**
     * Fase de lectura: valida el elemento y prepara el nodo a insertar
     * sin modificar el DOM.
     *
     * Devuelve `null` si el elemento ya fue procesado, si no tiene un `id`
     * válido, si la fuente no existe o si el destino está dentro de la
     * fuente (evita recursión).
     *
     * @param {Element} element - Elemento con el atributo `data-code-from`.
     * @returns {{element: HTMLElement, node: HTMLDivElement}|null}
     *   Elemento destino y nodo a insertar, o `null`.
     */
    prepareItem = (element) => {
        if (
            !(element instanceof HTMLElement) ||
            element.hasAttribute(this.processedAttr)
        ) {
            return null;
        }

        const { codeFrom, title = "Código", outerElement, initialState=false } =
            element.dataset;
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
                `[codeFrom] El destino está dentro de "#${id}". ` +
                "Se omite para evitar recursión."
            );
            return null;
        }

        return {
            element,
            node: this.buildDebugger(
                title.trim() || "Código",
                this.buildCodeText(source, this.toBoolean(outerElement)),
                { initialState } 
            )
        };
    };


    /**
     * Procesa todos los elementos `[data-code-from]` dentro del contexto.
     * Primero prepara todos los elementos válidos y después los inserta en
     * el DOM, así una lectura fallida no deja el DOM a medio modificar.
     *
     * @param {Document|HTMLElement} [context=document] - Contexto de búsqueda.
     * @returns {void}
     */
    render = (context = document) => {
        if (!context || typeof context.querySelectorAll !== "function") {
            console.warn("[codeFrom] Contexto inválido:", context);
            return;
        }

        const targets = context.querySelectorAll(this.selector);

        if (!targets.length) {
            return;
        }

        const items = [];

        for (const el of targets) {
            try {
                const item = this.prepareItem(el);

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
            element.setAttribute(this.processedAttr, "");
        }

        if (typeof this.abDebuggerStyle === "function") {
            this.abDebuggerStyle();
        }
    };

}

/**
 * Inicialización del componente. Ejemplo de uso:
 *
 * @example
 * document.addEventListener("DOMContentLoaded", () => {
 *     new CodeFrom().render(document);
 * });
 */