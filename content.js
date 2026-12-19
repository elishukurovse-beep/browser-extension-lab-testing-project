// content.js — runs only on configured lab origins (see manifest matches).
// B. Browser context demonstration.
// Shows what a content script can read from the page DOM. Intentionally limited
// to non-sensitive structural metadata. Output is logged to the PAGE console
// (regular webpage DevTools) so the difference from the extension's own
// service-worker console is visible.

(function () {
  // What an ordinary content script can see about the page it runs in:
  const info = {
    url: location.href,
    origin: location.origin,
    title: document.title,
    // Structural signals only — not form values, not storage, not cookies.
    metaTags: [...document.querySelectorAll("meta[name]")].map((m) => ({
      name: m.getAttribute("name"),
      content: m.getAttribute("content")
    })),
    linkCount: document.links.length,
    formCount: document.forms.length,
    headings: [...document.querySelectorAll("h1,h2")].map((h) => h.textContent.trim()).slice(0, 10)
  };

  console.debug("[lab-inspector:content] Page context visible to content script:", info);

  // Hand the context to the background worker for the central monitoring log.
  chrome.runtime.sendMessage({ cmd: "pageInfo", info }, () => void chrome.runtime.lastError);
})();
