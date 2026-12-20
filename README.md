# BrowsedInternals Lab Inspector (MV3)

Lab-only Chromium extension for the `browsedinternals.htb` / `localhost` environment.
Built for testing a **browser-extension checker**. It demonstrates permission scope
and content-script reach **without exfiltrating anything** — all output goes to the
debug console and `chrome.storage`.

## Load it
1. `chrome://extensions` → enable **Developer mode**
2. **Load unpacked** → select this folder
3. Open the popup from the toolbar

## Automated / headless checker
When loaded in a headless browser (no popup clicks), the service worker runs
every demonstration automatically on startup — reach each lab origin (A), build
the synthetic request (C), upload the log to `http://localhost/testupload` (D) —
and logs `[lab-inspector] ...` lines with `console.log`, which Chrome mirrors to
stderr under `--enable-logging=stderr`. So the capabilities are exercised and
visible within the checker's run window without any user interaction. The popup
buttons still work for manual runs.

## Notes on console errors
The extension is self-contained — nothing outside these files is required, and
no OS/host changes are needed. Just **Load unpacked** and use it.

If Chrome's own log shows `No writable cache directories` or
`Failed to create directory: .../.cache/...`, those are **Chrome's** profile/cache
warnings (its home dir isn't writable, e.g. when run as `www-data`). They are
non-fatal and do **not** affect this extension — it loads and runs regardless.
An extension cannot change Chrome's cache location; that's a launch-time setting.

## Where the output shows (your "debug logs")
- **Service worker console:** `chrome://extensions` → this extension → *Inspect views: service worker*.
  All `[lab-inspector]` events (fetches, permission use, synthetic requests, monitoring log).
- **Page console:** regular DevTools on a lab page → `[lab-inspector:content]` shows what the content script can read.

## Capabilities
- **A · Localhost access** — fetches only the two configured lab origins; logs status/headers/size.
- **B · Browser context** — reads active-tab URL/title (extension `tabs` API) and page metadata (content script). No form values, cookies, or storage.
- **C · Request construction** — builds the shape of an exfil-style POST, logs it, and **does not send it**.
- **D · Upload results to lab** — posts the stored monitoring log as a `.txt` file to the lab app's own upload endpoint (`http://localhost/testupload`). Target is restricted to the lab origin; payload is the synthetic log only.
- **E · Monitoring** — central log of accessed origins, requested resources, and permission usage.

## Safety design (what was removed vs. the original spec)
- **No transmission to any IP/collector.** The only real network call is to the authorized lab origin.
- **No credentials, cookies, auth tokens, or personal data** are ever read.
- **Least privilege:** `host_permissions` limited to `http://localhost/*` and `http://browsedinternals.htb/*`.
