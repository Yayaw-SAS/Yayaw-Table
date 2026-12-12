/**
 * Rich text without a heavy editor: a small allow-list sanitizer that works
 * on strings (servers, tests and both editions run it), and conversions
 * between that HTML and Markdown. Only paragraphs, line breaks, bold,
 * italic, underline, strike, lists, quotes, inline code, level 2 and 3
 * headings and http(s) / mailto links survive; every attribute but a safe
 * `href` is dropped, and the text is escaped.
 */

const ALLOWED_TAGS = new Set([
  "a",
  "b",
  "blockquote",
  "br",
  "code",
  "em",
  "h2",
  "h3",
  "i",
  "li",
  "ol",
  "p",
  "s",
  "strong",
  "u",
  "ul",
]);
const VOID_TAGS = new Set(["br"]);
/** Elements whose content is dropped with them. */
const DROPPED_CONTENT = new Set([
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "template",
  "noscript",
  "svg",
  "math",
]);
const RENAMED: Record<string, string> = {
  b: "strong",
  i: "em",
  div: "p",
  strike: "s",
  del: "s",
  h1: "h2",
  h4: "h3",
  h5: "h3",
  h6: "h3",
};

const TOKEN = /<!--[\s\S]*?-->|<\/?([a-zA-Z][\w-]*)([^>]*)>|([^<]+)|(<)/g;
const HREF = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i;
const SAFE_HREF = /^(?:https?:\/\/|mailto:)/i;
const ENTITY = /&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi;
const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

/** HTML entities read back as characters. */
export function decodeEntities(text: string): string {
  return text.replace(ENTITY, (_match, code: string) => {
    const lower = code.toLowerCase();
    if (lower.startsWith("#x")) {
      return String.fromCodePoint(Number.parseInt(lower.slice(2), 16));
    }
    if (lower.startsWith("#")) {
      return String.fromCodePoint(Number.parseInt(lower.slice(1), 10));
    }
    return NAMED_ENTITIES[lower] ?? "";
  });
}

/** Text escaped for HTML. */
export function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** A link target kept by the sanitizer, or undefined. */
export function safeLinkHref(href: string | undefined): string | undefined {
  const value = decodeEntities(href ?? "").trim();
  return SAFE_HREF.test(value) ? value : undefined;
}

function openTag(name: string, attributes: string): string {
  if (name !== "a") {
    return `<${name}>`;
  }
  const match = HREF.exec(attributes);
  const href = safeLinkHref(match?.[1] ?? match?.[2] ?? match?.[3]);
  return href
    ? `<a href="${escapeHtml(href)}" rel="noopener noreferrer" target="_blank">`
    : "<a>";
}

interface SanitizeState {
  out: string[];
  open: string[];
  dropping: string | undefined;
}

function sanitizeTag(
  state: SanitizeState,
  rawName: string,
  attributes: string,
  closing: boolean
): void {
  const lower = rawName.toLowerCase();
  if (state.dropping) {
    if (closing && lower === state.dropping) {
      state.dropping = undefined;
    }
    return;
  }
  if (DROPPED_CONTENT.has(lower)) {
    if (!(closing || attributes.trim().endsWith("/"))) {
      state.dropping = lower;
    }
    return;
  }
  const name = RENAMED[lower] ?? lower;
  if (!ALLOWED_TAGS.has(name)) {
    return;
  }
  if (VOID_TAGS.has(name)) {
    if (!closing) {
      state.out.push("<br>");
    }
    return;
  }
  if (!closing) {
    state.open.push(name);
    state.out.push(openTag(name, attributes));
    return;
  }
  const index = state.open.lastIndexOf(name);
  if (index === -1) {
    return;
  }
  for (const tag of state.open.splice(index).reverse()) {
    state.out.push(`</${tag}>`);
  }
}

/**
 * Rich text HTML reduced to the allow-list: what an editor, a paste or a
 * server sent becomes safe to show. Unclosed tags are closed.
 */
export function sanitizeRichText(html: unknown): string {
  if (typeof html !== "string" || !html) {
    return "";
  }
  const state: SanitizeState = { out: [], open: [], dropping: undefined };
  for (const match of html.matchAll(TOKEN)) {
    const [whole, tag, attributes, text, lone] = match;
    if (whole.startsWith("<!--")) {
      continue;
    }
    if (tag) {
      sanitizeTag(state, tag, attributes ?? "", whole.startsWith("</"));
    } else if (!state.dropping) {
      state.out.push(escapeHtml(decodeEntities(text ?? lone ?? "")));
    }
  }
  for (const tag of state.open.reverse()) {
    state.out.push(`</${tag}>`);
  }
  return state.out.join("").replace(EMPTY_PARAGRAPHS, "").trim();
}

const EMPTY_PARAGRAPHS = /<p>(?:\s|<br>)*<\/p>/g;
const BLOCK_END = /<\/(?:p|li|h2|h3|blockquote)>|<br>/g;
const ANY_TAG = /<[^>]+>/g;
const SPACES = /[ \t ]+/g;
const BLANK_LINES = /\n{3,}/g;

/** The words of rich text, without markup: cells, exports, length checks. */
export function richTextPlain(html: unknown): string {
  if (typeof html !== "string") {
    return "";
  }
  return decodeEntities(html.replace(BLOCK_END, "\n").replace(ANY_TAG, ""))
    .replace(SPACES, " ")
    .replace(BLANK_LINES, "\n\n")
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .trim();
}

// Markdown --------------------------------------------------------------------

const MD_INLINE: [RegExp, string][] = [
  [/<strong>([\s\S]*?)<\/strong>/g, "**$1**"],
  [/<em>([\s\S]*?)<\/em>/g, "*$1*"],
  [/<s>([\s\S]*?)<\/s>/g, "~~$1~~"],
  [/<u>([\s\S]*?)<\/u>/g, "$1"],
  [/<code>([\s\S]*?)<\/code>/g, "`$1`"],
  [/<a href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g, "[$2]($1)"],
  [/<a>([\s\S]*?)<\/a>/g, "$1"],
  [/<br>/g, "  \n"],
];
const MD_LIST = /<(ul|ol)>([\s\S]*?)<\/\1>/g;
const MD_ITEM = /<li>([\s\S]*?)<\/li>/g;
const MD_BLOCKS: [RegExp, string][] = [
  [/<h2>([\s\S]*?)<\/h2>/g, "## $1\n\n"],
  [/<h3>([\s\S]*?)<\/h3>/g, "### $1\n\n"],
  [/<blockquote>([\s\S]*?)<\/blockquote>/g, "> $1\n\n"],
  [/<p>([\s\S]*?)<\/p>/g, "$1\n\n"],
];

function inlineMarkdown(html: string): string {
  let text = html;
  for (const [pattern, replacement] of MD_INLINE) {
    text = text.replace(pattern, replacement);
  }
  return text;
}

/** Sanitized rich text as Markdown. */
export function richTextToMarkdown(html: unknown): string {
  let text = sanitizeRichText(html);
  text = text.replace(MD_LIST, (_match, kind: string, items: string) => {
    let index = 0;
    return `${[...items.matchAll(MD_ITEM)]
      .map((item) => {
        index += 1;
        const marker = kind === "ol" ? `${index}.` : "-";
        return `${marker} ${(item[1] ?? "").replace(ANY_TAG, "")}`;
      })
      .join("\n")}\n\n`;
  });
  for (const [pattern, replacement] of MD_BLOCKS) {
    text = text.replace(pattern, replacement);
  }
  return decodeEntities(inlineMarkdown(text).replace(ANY_TAG, ""))
    .replace(BLANK_LINES, "\n\n")
    .trim();
}

const MD_ESCAPED_INLINE: [RegExp, string][] = [
  [/\*\*([^*]+)\*\*/g, "<strong>$1</strong>"],
  [/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>"],
  [/~~([^~]+)~~/g, "<s>$1</s>"],
  [/`([^`]+)`/g, "<code>$1</code>"],
  [/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>'],
];
const MD_BULLET = /^\s*[-*+]\s+(.*)$/;
const MD_NUMBER = /^\s*\d+[.)]\s+(.*)$/;
const MD_HEADING = /^(#{1,6})\s+(.*)$/;
const MD_QUOTE = /^>\s?(.*)$/;
const MD_HARD_BREAK = / {2,}$/;

function markdownInline(line: string): string {
  let html = escapeHtml(line);
  for (const [pattern, replacement] of MD_ESCAPED_INLINE) {
    html = html.replace(pattern, replacement);
  }
  return html;
}

interface MarkdownBlock {
  kind: "ol" | "p" | "ul";
  lines: string[];
}

function markdownLineBlock(
  line: string
): { kind: MarkdownBlock["kind"]; text: string } | { html: string } {
  const heading = MD_HEADING.exec(line);
  if (heading) {
    const level = (heading[1] ?? "").length <= 2 ? "h2" : "h3";
    return { html: `<${level}>${markdownInline(heading[2] ?? "")}</${level}>` };
  }
  const quote = MD_QUOTE.exec(line);
  if (quote) {
    return {
      html: `<blockquote>${markdownInline(quote[1] ?? "")}</blockquote>`,
    };
  }
  const bullet = MD_BULLET.exec(line);
  if (bullet) {
    return { kind: "ul", text: bullet[1] ?? "" };
  }
  const numbered = MD_NUMBER.exec(line);
  if (numbered) {
    return { kind: "ol", text: numbered[1] ?? "" };
  }
  return { kind: "p", text: line };
}

function closeBlock(block: MarkdownBlock | undefined, out: string[]): void {
  if (!block) {
    return;
  }
  if (block.kind === "p") {
    out.push(
      `<p>${block.lines
        .map((line, index) =>
          index < block.lines.length - 1 && MD_HARD_BREAK.test(line)
            ? `${markdownInline(line.trimEnd())}<br>`
            : markdownInline(line.trim())
        )
        .join(" ")
        .replaceAll("<br> ", "<br>")}</p>`
    );
    return;
  }
  out.push(
    `<${block.kind}>${block.lines.map((line) => `<li>${markdownInline(line)}</li>`).join("")}</${block.kind}>`
  );
}

/** Markdown read as sanitized rich text (the subset the editor writes). */
export function markdownToRichText(markdown: unknown): string {
  if (typeof markdown !== "string" || !markdown.trim()) {
    return "";
  }
  const out: string[] = [];
  let block: MarkdownBlock | undefined;
  for (const line of markdown.replaceAll("\r\n", "\n").split("\n")) {
    if (!line.trim()) {
      closeBlock(block, out);
      block = undefined;
      continue;
    }
    const parsed = markdownLineBlock(line);
    if ("html" in parsed) {
      closeBlock(block, out);
      block = undefined;
      out.push(parsed.html);
    } else if (block?.kind === parsed.kind) {
      block.lines.push(parsed.text);
    } else {
      closeBlock(block, out);
      block = { kind: parsed.kind, lines: [parsed.text] };
    }
  }
  closeBlock(block, out);
  return sanitizeRichText(out.join(""));
}

/** How a rich text field stores its value. */
export type RichTextFormat = "html" | "markdown";

/** The stored value as sanitized HTML, whatever the field stores. */
export function richTextHtml(
  value: unknown,
  format: RichTextFormat = "html"
): string {
  return format === "markdown"
    ? markdownToRichText(value)
    : sanitizeRichText(value);
}

/** Editor HTML as the value the field stores. */
export function richTextValue(
  html: string,
  format: RichTextFormat = "html"
): string {
  return format === "markdown"
    ? richTextToMarkdown(html)
    : sanitizeRichText(html);
}
