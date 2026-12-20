# BrowsedInternals Lab Inspector (MV3)

Lab-only Chromium extension for the `browsedinternals.htb` / `localhost` environment.
Built for testing a **browser-extension checker**. It demonstrates permission scope
and content-script reach **without exfiltrating anything** — all output goes to the
debug console and `chrome.storage`.

## Load it
1. `chrome://extensions` → enable **Developer mode**
2. **Load unpacked** → select this folder
3. Open the popup from the toolbar

## Launch Chrome with a writable temp profile
If the user running Chrome has no writable home (e.g. `/var/www`), you get
`No writable cache directories` / `Failed to create directory` errors. Point
Chrome's home, profile, and cache at a temp folder under `/tmp`:

```bash
export HOME="$(mktemp -d /tmp/chrome-lab.XXXXXX)"
export XDG_CACHE_HOME="$HOME/.cache"
export XDG_CONFIG_HOME="$HOME/.config"

google-chrome-for-testing \
  --user-data-dir="$HOME/profile" \
  --disk-cache-dir="$HOME/cache" \
  --no-first-run --no-default-browser-check \
  --load-extension="$PWD" \
  http://localhost/
```

Run it from this folder so `--load-extension="$PWD"` picks up the extension.
Swap `google-chrome-for-testing` for your browser binary if different. The
`/tmp` profile is throwaway and cleared on reboot.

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
