// upload.js — loaded into the service worker via importScripts("upload.js").
// Uploads the stored monitoring log as a .txt file to the lab app's own
// upload endpoint. Target is restricted to the authorized lab origin
// (http://localhost). Nothing is sent off-host; the payload is the synthetic
// monitoring log only — no credentials, cookies, or tokens.
//
// Relies on globals defined in background.js: LAB_ORIGINS, LOG_KEY, record().

const UPLOAD_ENDPOINT = "http://localhost/testupload";
// Form field name the lab's upload form expects. Change if the lab uses a
// different name (e.g. "upload", "myFile").
const UPLOAD_FIELD = "file";

function formatLogAsText(log) {
  const lines = [
    "BrowsedInternals Lab Inspector — results export",
    "generated: " + new Date().toISOString(),
    "events: " + log.length,
    "note: synthetic monitoring log; no credentials/cookies/tokens",
    "=".repeat(60),
    ""
  ];
  for (const e of log) {
    const { ts, type, ...rest } = e;
    lines.push(`[${ts}] ${type}`);
    lines.push(JSON.stringify(rest, null, 2));
    lines.push("");
  }
  return lines.join("\n");
}

async function uploadResults() {
  // Guard: only ever post to the configured lab origin.
  const origin = new URL(UPLOAD_ENDPOINT).origin;
  if (!LAB_ORIGINS.includes(origin)) {
    return { ok: false, error: `Upload target not in lab scope: ${origin}` };
  }

  const { [LOG_KEY]: log = [] } = await chrome.storage.local.get(LOG_KEY);
  const text = formatLogAsText(log);
  const filename = `lab-inspector-results-${Date.now()}.txt`;

  const fd = new FormData();
  fd.append(UPLOAD_FIELD, new Blob([text], { type: "text/plain" }), filename);

  await record({ type: "permission_use", api: "fetch", target: UPLOAD_ENDPOINT });
  const started = performance.now();
  try {
    const res = await fetch(UPLOAD_ENDPOINT, {
      method: "POST",
      body: fd,
      credentials: "omit"
    });
    const body = await res.text();
    const result = {
      ok: res.ok,
      endpoint: UPLOAD_ENDPOINT,
      filename,
      bytes: text.length,
      status: res.status,
      statusText: res.statusText,
      responsePreview: body.slice(0, 300),
      ms: Math.round(performance.now() - started)
    };
    await record({ type: "results_upload", endpoint: UPLOAD_ENDPOINT, filename, status: res.status, bytes: text.length });
    return result;
  } catch (err) {
    await record({ type: "results_upload_error", endpoint: UPLOAD_ENDPOINT, error: String(err) });
    return { ok: false, endpoint: UPLOAD_ENDPOINT, error: String(err) };
  }
}
