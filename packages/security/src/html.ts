import sanitizeHtml from "sanitize-html";

function isLoopback(src: string): boolean {
  try {
    return ["localhost", "127.0.0.1"].includes(new URL(src).hostname);
  } catch {
    return false;
  }
}

const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    "p",
    "div",
    "br",
    "h1",
    "h2",
    "h3",
    "h4",
    "strong",
    "b",
    "em",
    "i",
    "u",
    "s",
    "blockquote",
    "ul",
    "ol",
    "li",
    "a",
    "img",
    "figure",
    "figcaption",
    "hr",
    "code",
    "pre",
  ],
  allowedAttributes: {
    a: ["href", "title", "target", "rel"],
    img: ["src", "alt", "width", "height", "loading"],
    "*": ["style"],
  },
  allowedStyles: { "*": { "text-align": [/^(left|right|center|justify)$/] } },
  allowedSchemes: ["https", "http", "mailto"],
  allowedSchemesByTag: { img: ["https", "http"] },
  exclusiveFilter: (frame) => {
    const src = frame.attribs["src"] ?? "";
    return frame.tag === "img" && /^http:/i.test(src) && !isLoopback(src);
  },
  allowProtocolRelative: false,
  disallowedTagsMode: "discard",
  transformTags: {
    a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer" }),
    // body images sit below the title and banner: load them as the reader scrolls
    img: sanitizeHtml.simpleTransform("img", { loading: "lazy" }),
  },
};

export function sanitizeRichText(html: string): string {
  return sanitizeHtml(html, OPTIONS);
}

/** `sanitizeRichText`, and "" when nothing would show: an editor box left empty is still a `<div>`. */
export function richTextOrEmpty(html: string): string {
  const clean = sanitizeRichText(html);
  return clean.includes("<img") || htmlToText(clean) !== "" ? clean : "";
}

/** Rich text shown under a page's own h1: a body that uses h1 has its headings moved one level down. */
export function articleHtml(html: string): string {
  const clean = sanitizeRichText(html);
  if (!clean.includes("<h1")) return clean;
  return clean.replace(/(<\/?h)([123])(?=[\s>])/g, (_, tag, level) => `${tag}${Number(level) + 1}`);
}

export function htmlToText(html: string): string {
  return sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} }).trim();
}
