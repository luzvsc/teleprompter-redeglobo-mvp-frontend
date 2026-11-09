/**
 * Utilitários para parsing do roteiro TipTap e suporte a formatação rica (HTML).
 * Preserva estilos de negrito, sublinhado, itálico, títulos e alinhamentos de texto (TextAlign)
 * tanto no Teleprompter principal quanto na Segunda Tela (HDMI / Palco).
 */

/**
 * Converte entidades HTML comuns para caracteres legíveis
 * @param {string} value
 * @returns {string}
 */
export const decodeHtmlEntities = (value) =>
  String(value || "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");

/**
 * Converte a lauda em HTML para texto puro (utilizado no speech-to-text e busca de palavras)
 * @param {string} html
 * @returns {string}
 */
export const laudaToPlainText = (html) => {
  if (!html) return "";
  return decodeHtmlEntities(
    String(html)
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<\/(p|div|h[1-6]|li|tr|blockquote)>/gi, "\n")
      .replace(/<li[^>]*>/gi, "\u2022 ")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
};

/**
 * Converte um roteiro (com blocos de retranca + lauda em HTML) em uma lista de blocos
 * de leitura semânticos para o teleprompter, preservando a marcação HTML original para renderização.
 *
 * @param {object} script - Objeto do roteiro com `blocos: [{ retranca, lauda }]`
 * @returns {Array<{ id: number, text: string, html: string, textAlign: string, retranca: string, words: string[] }>}
 */
export const parseScriptToBlocks = (script = {}) => {
  const scriptBlocks = Array.isArray(script?.blocos) ? script.blocos : [];

  const parsedFromScript = scriptBlocks.flatMap((scriptBlock) => {
    const laudaHtml = scriptBlock?.lauda || "";
    const retranca =
      typeof scriptBlock?.retranca === "string"
        ? scriptBlock.retranca.trim()
        : "";

    if (!laudaHtml) {
      return [];
    }

    // No navegador, utiliza o DOMParser nativo para extrair os blocos semânticos do TipTap
    if (typeof DOMParser !== "undefined") {
      try {
        const parser = new DOMParser();
        const doc = parser.parseFromString(laudaHtml, "text/html");
        const children = Array.from(doc.body.children);

        if (children.length > 0) {
          const result = [];
          let isFirstForRetranca = true;

          for (const child of children) {
            // Clona o nó para substituir <br> por espaço antes de extrair o textContent
            // evitando que palavras adjacentes a quebras de linha se fundam
            const clone = child.cloneNode(true);
            clone.querySelectorAll("br").forEach((br) => br.replaceWith(" "));
            const text = (clone.textContent || "")
              .replace(/\u00a0/g, " ")
              .trim();

            // Descarta blocos completamente vazios (ex: parágrafos em branco com apenas <br>)
            if (!text && !child.querySelector("img, svg")) {
              continue;
            }

            // Detecta alinhamento definido pelo TipTap (@tiptap/extension-text-align)
            const styleAlign = child.style.textAlign;
            const classAlign =
              child.classList.contains("has-text-align-center") ||
              child.classList.contains("text-center")
                ? "center"
                : child.classList.contains("has-text-align-right") ||
                  child.classList.contains("text-right")
                ? "right"
                : child.classList.contains("has-text-align-justify") ||
                  child.classList.contains("text-justify")
                ? "justify"
                : "";

            const textAlign = styleAlign || classAlign || "";

            result.push({
              html: child.outerHTML,
              text,
              textAlign,
              retranca: isFirstForRetranca ? retranca : "",
              words: text.split(/\s+/).filter(Boolean),
            });

            isFirstForRetranca = false;
          }

          if (result.length > 0) {
            return result;
          }
        }
      } catch (e) {
        console.warn("Erro ao fazer parse do HTML com DOMParser:", e);
      }
    }

    // Fallback: caso o conteúdo seja texto puro ou o DOMParser não retorne filhos
    const plainLines = laudaToPlainText(laudaHtml)
      .split(/\n+/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    return plainLines.map((text, index) => ({
      html: `<p>${text}</p>`,
      text,
      textAlign: "",
      retranca: index === 0 ? retranca : "",
      words: text.split(/\s+/).filter(Boolean),
    }));
  });

  // Compatibilidade com roteiros legados que utilizavam plainText ou content
  const legacyText =
    typeof script?.plainText === "string"
      ? script.plainText
      : typeof script?.content === "string"
      ? script.content
      : "";

  const finalBlocks =
    parsedFromScript.length > 0
      ? parsedFromScript
      : legacyText
      ? legacyText
          .split(/\n+/)
          .map((l) => l.trim())
          .filter((l) => l.length > 0)
          .map((text) => ({
            html: `<p>${text}</p>`,
            text,
            textAlign: "",
            retranca: "",
            words: text.split(/\s+/).filter(Boolean),
          }))
      : [];

  return finalBlocks.map((block, index) => ({
    ...block,
    id: index,
  }));
};
