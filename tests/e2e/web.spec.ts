import { expect, test } from "@playwright/test";

test("web home responds with security headers", async ({ request }) => {
  const response = await request.get("/");
  expect(response.status()).toBe(200);
  expect(response.headers()["x-content-type-options"]).toBe("nosniff");
  expect(response.headers()["x-powered-by"]).toBeUndefined();
  const html = await response.text();
  expect(html).not.toContain("Google data notice");
});

test("public pages are available without signing in", async ({ request }) => {
  for (const [path, title] of [
    ["/", "Asia dan Oseania"],
    ["/news", "Blog &amp; Articles"],
    ["/map", "Map of PPI Associations"],
    ["/events", "Events"],
    ["/gallery", "Our Gallery"],
    ["/about", "About us"],
    ["/terms", "Terms and Conditions"],
    ["/privacy", "Privacy Policy"],
  ] as const) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(200);
    expect(await response.text(), path).toContain(title);
  }
});

test("search engines find the sitemap; links carry a preview image", async ({ request }) => {
  expect(await (await request.get("/robots.txt")).text()).toContain("/sitemap.xml");
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  expect(await sitemap.text()).toContain("/about</loc>");
  expect(await (await request.get("/about")).text()).toMatch(
    /property="og:image" content="[^"]+\/share\.png"/,
  );
});

test("old /articles links go to /news; unknown articles show the 404 page", async ({ request }) => {
  const moved = await request.get("/articles", { maxRedirects: 0 });
  expect(moved.status()).toBe(308);
  expect(moved.headers()["location"]).toBe("/news");
  for (const path of ["/news/Not A Slug", "/events/Not A Slug", "/gallery/Not A Slug"]) {
    const html = await (await request.get(path)).text();
    expect(html, path).toContain("Page not found");
    expect(html, path).toContain('<meta name="robots" content="noindex"/>');
  }
});

test("newsletter: the field is on Home; links do nothing until a button is pressed", async ({
  request,
}) => {
  expect(await (await request.get("/")).text()).toContain('type="email"');
  const confirm = await (await request.get("/newsletter/confirm")).text();
  expect(confirm).toContain("This link is not valid.");
  const unsubscribe = await (await request.get("/newsletter/unsubscribe?t=abc")).text();
  expect(unsubscribe).toContain("Unsubscribe");
});

test("sign-in, sign-up and password-reset pages are available", async ({ request }) => {
  for (const [path, text] of [
    ["/login", "Sign in"],
    ["/signup", "Create account"],
    ["/forgot-password", "Reset your password"],
  ] as const) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    const html = await response.text();
    expect(html).toContain(text);
    expect(html).toContain('href="/privacy"');
    expect(html).toContain('href="/terms"');
    expect(html).not.toContain("Back to home");
    if (path !== "/forgot-password")
      for (const option of ["Continue with passkey", "Continue with Google", "Continue with email"])
        expect(html, path).toContain(option);
  }
});

test("the settings pages require a session", async ({ request }) => {
  const old = await request.get("/account/profile?next=/events", { maxRedirects: 0 });
  expect(old.headers()["location"]).toContain("/settings/profile?next=");
  for (const tab of ["account", "certificates"]) {
    const response = await request.get(`/settings/${tab}`, { maxRedirects: 0 });
    expect(response.status(), tab).toBe(307);
    expect(response.headers()["location"], tab).toContain("/login");
  }
});

test("English by default; the lang cookie switches to Indonesian", async ({ request }) => {
  expect(await (await request.get("/about")).text()).toContain('<html lang="en"');
  const response = await request.get("/about", { headers: { cookie: "lang=id" } });
  expect(await response.text()).toContain("Tentang kami");
});

test("unknown public form links show the 404 page", async ({ request }) => {
  for (const path of ["/f/unknownToken000000000000", "/f/not-a-token"]) {
    const html = await (await request.get(path)).text();
    expect(html, path).toContain("Page not found");
  }
});

test("document verification: the code page needs no sign-in and is never indexed", async ({
  request,
}) => {
  const response = await request.get("/verify");
  expect(response.status()).toBe(200);
  const html = await response.text();
  expect(html).toContain("Document Verification");
  expect(html).toContain('name="robots" content="noindex, nofollow"');
  const bad = await (await request.get("/verify?code=not-a-code")).text();
  expect(bad).toContain("8F3KM-QRTVW");
});
