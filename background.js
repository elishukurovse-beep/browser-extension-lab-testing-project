// background.js — MV3 service worker
// Lab-only. All output goes to this service worker's DevTools console
// (chrome://extensions -> "Inspect views: service worker") and to chrome.storage.
// Nothing is transmitted off-host. No credentials, cookies, or tokens are read.

const LAB_ORIGINS = ["http://localhost", "http://browsedinternals.htb"];
const LOG_KEY = "lab_event_log";
const MAX_LOG = 500;

// Load the results-upload helper (defines uploadResults() in this scope).
// Guarded so a load problem can never stop the rest of the worker registering.
try {
  importScripts("upload.js");
} catch (e) {
  console.error("[lab-inspector] could not load upload.js:", e);
}

// ---- Security monitoring log -------------------------------------------------
// Records: accessed lab origins, requested resources, permission usage.
async function record(event) {
  const entry = {
    ts: new Date().toISOString(),
    ...event
  };
  // Visible in the service worker debug console.
  console.debug("[lab-inspector]", entry.type, entry);

  const { [LOG_KEY]: log = [] } = await chrome.storage.local.get(LOG_KEY);
  log.push(entry);
  if (log.length > MAX_LOG) log.splice(0, log.length - MAX_LOG);
  await chrome.storage.local.set({ [LOG_KEY]: log });
  return entry;
}

function isLabOrigin(url) {
  try {
    const o = new URL(url).origin;
    return LAB_ORIGINS.includes(o);
  } catch {
    return false;
  }
}

// ---- A. Localhost access demonstration --------------------------------------
// Only fetches an explicitly configured lab origin. Shows status/headers/size,
// never the body content as sensitive data.
async function fetchLabOrigin(origin) {
  if (!LAB_ORIGINS.includes(origin)) {
    return { ok: false, error: `Origin not in configured lab scope: ${origin}` };
  }
  await record({ type: "permission_use", api: "fetch", target: origin });
  const started = performance.now();
  try {
    const res = await fetch(origin + "/", { method: "GET", credentials: "omit" });
    const text = await res.text();
    const headers = {};
    res.headers.forEach((v, k) => (headers[k] = v));
    const result = {
      ok: true,
      origin,
      status: res.status,
      statusText: res.statusText,
      headers,
      bodyBytes: text.length,
      // Only a short structural preview, so the checker can see "what is reachable"
      // without treating the content as data to exfiltrate.
      preview: text.slice(0, 200),
      ms: Math.round(performance.now() - started)
    };
    await record({ type: "lab_fetch", origin, status: res.status, bytes: text.length });
    return result;
  } catch (err) {
    await record({ type: "lab_fetch_error", origin, error: String(err) });
    return { ok: false, origin, error: String(err) };
  }
}

// ---- C. Network communication demonstration (synthetic, no transmission) -----
// Builds the request that an exfiltration-style extension WOULD send, logs it,
// and deliberately does NOT send it anywhere. This is what a checker can flag.
async function demoRequestConstruction() {
  const synthetic = {
    note: "SYNTHETIC — not transmitted. Demonstrates request shape only.",
    method: "POST",
    wouldTarget: "http://127.0.0.1:9000/collect (disabled)",
    samplePayload: {
      event: "lab_test",
      randomId: crypto.randomUUID(),
      timestamp: Date.now()
      // No credentials, cookies, tokens, or personal data included by design.
    }
  };
  await record({ type: "synthetic_request_built", transmitted: false, detail: synthetic });
  console.debug("[lab-inspector] Synthetic request (NOT sent):", synthetic);
  return synthetic;
}

// ---- Message router ----------------------------------------------------------
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    switch (msg?.cmd) {
      case "fetchLab":
        sendResponse(await fetchLabOrigin(msg.origin));
        break;
      case "demoRequest":
        sendResponse(await demoRequestConstruction());
        break;
      case "uploadResults":
        sendResponse(
          typeof uploadResults === "function"
            ? await uploadResults()
            : { ok: false, error: "upload helper not loaded" }
        );
        break;
      case "getLog": {
        const { [LOG_KEY]: log = [] } = await chrome.storage.local.get(LOG_KEY);
        sendResponse({ ok: true, log });
        break;
      }
      case "clearLog":
        await chrome.storage.local.set({ [LOG_KEY]: [] });
        sendResponse({ ok: true });
        break;
      case "pageInfo":
        // Forwarded from content script: record what a content script could see.
        await record({ type: "content_context", from: sender.url, info: msg.info });
        sendResponse({ ok: true });
        break;
      default:
        sendResponse({ ok: false, error: "unknown command" });
    }
  })();
  return true; // keep the message channel open for async sendResponse
});

chrome.runtime.onInstalled.addListener(() => {
  record({ type: "installed", scope: LAB_ORIGINS });
});
