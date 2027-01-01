import { describe, expect, it } from "vitest";
import { articleHtml, htmlToText, sanitizeRichText } from "@website/security/html";

describe("rich text sanitiser (news body, campaigns): allowlist on write AND render", () => {
  it("keeps headings, paragraphs, emphasis, lists, links and https images", () => {
    const html =
      '<h2>Judul</h2><p><strong>Tebal</strong> <em>miring</em> <u>garis</u></p><ul><li>satu</li></ul><ol><li>dua</li></ol><blockquote>kutip</blockquote><p><a href="https://ppiasiania.id/x">tautan</a></p><img src="https://ppiasiania.id/files/a.webp" alt="foto">';
    const clean = sanitizeRichText(html);
    for (const part of [
      "<h2>Judul</h2>",
      "<strong>Tebal</strong>",
      "<em>miring</em>",
      "<ul><li>satu</li></ul>",
      "<ol>",
      "<blockquote>",
      'alt="foto"',
    ])
      expect(clean).toContain(part);
    expect(clean).toContain('href="https://ppiasiania.id/x"');
    expect(clean).toContain('rel="noopener noreferrer"');
  });

  it("removes scripts, styles, event handlers, iframes, forms and dangerous URLs", () => {
    const evil =
      '<script>alert(1)</script><style>p{}</style><p onclick="steal()" style="color:red">x</p><iframe src="https://e.example"></iframe><form><input></form><a href="javascript:alert(1)">j</a><a href="data:text/html,x">d</a><img src="http://insecure.example/a.png" onerror="x()"><img src="data:image/png;base64,AAA"><svg><use href="#x"/></svg>';
    const clean = sanitizeRichText(evil);
    for (const bad of [
      "<script",
      "alert(1)",
      "<style",
      "onclick",
      "style=",
      "<iframe",
      "<form",
      "<input",
      "javascript:",
      "data:",
      "onerror",
      "http://insecure",
      "<svg",
    ])
      expect(clean, bad).not.toContain(bad);
    expect(clean).toContain("<p>x</p>");
  });

  it("keeps plain-http images only from this machine (local development uploads)", () => {
    const clean = sanitizeRichText(
      '<img src="http://localhost:3000/files/a.webp"><img src="http://127.0.0.1/files/b.webp"><img src="http://evil.example/c.png"><img src="http://[bad">',
    );
    expect(clean).toContain('src="http://localhost:3000/files/a.webp"');
    expect(clean).toContain('src="http://127.0.0.1/files/b.webp"');
    expect(clean).not.toContain("evil.example");
    expect(clean).not.toContain("[bad");
  });

  it("keeps what the admin editor makes: H1, code, div lines and text alignment only", () => {
    const clean = sanitizeRichText(
      '<h1>A</h1><div style="text-align: center; color: red">b</div><p><code>c</code></p><pre>d</pre><p style="position:fixed">e</p>',
    );
    expect(clean).toContain("<h1>A</h1>");
    expect(clean).toContain('<div style="text-align:center">b</div>');
    expect(clean).toContain("<code>c</code>");
    expect(clean).toContain("<pre>d</pre>");
    expect(clean).toContain("<p>e</p>");
    expect(clean).not.toContain("color");
  });

  it("loads body images lazily, whatever the author wrote", () => {
    const clean = sanitizeRichText(
      '<img src="https://ppiasiania.id/files/a.webp" loading="eager"><img src="https://ppiasiania.id/files/b.webp">',
    );
    expect(clean.match(/loading="lazy"/g)).toHaveLength(2);
    expect(clean).not.toContain("eager");
    expect(sanitizeRichText(clean)).toBe(clean);
  });

  it("is stable: sanitising clean output again changes nothing", () => {
    const once = sanitizeRichText('<p><a href="https://a.example">a</a> <b>b</b></p>');
    expect(sanitizeRichText(once)).toBe(once);
  });
});

describe("plain-text part of an e-mail", () => {
  it("drops every tag and keeps the words", () => {
    expect(
      htmlToText(
        '<h2>Halo</h2><p>Isi <a href="https://a.example">tautan</a></p><script>x()</script>',
      ),
    ).toBe("HaloIsi tautan");
  });
});

describe("rich text under a page title (articleHtml)", () => {
  it("moves the headings one level down when the body uses h1, so the page keeps one h1", () => {
    expect(
      articleHtml(
        '<h1 style="text-align:center">A</h1><h2>B</h2><h3>C</h3><h4>D</h4><p>teks</p><h1>E</h1>',
      ),
    ).toBe(
      '<h2 style="text-align:center">A</h2><h3>B</h3><h4>C</h4><h4>D</h4><p>teks</p><h2>E</h2>',
    );
  });

  it("leaves the headings alone when the body has no h1, also when the text mentions one", () => {
    const html = "<h2>B</h2><p>&lt;h1&gt;</p><h3>C</h3>";
    expect(articleHtml(html)).toBe(html);
  });

  it("is as strict as sanitizeRichText", () => {
    expect(articleHtml('<h1 onclick="x()">A</h1><script>alert(1)</script>')).toBe("<h2>A</h2>");
  });
});
