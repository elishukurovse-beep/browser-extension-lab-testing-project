// popup.js — controls the lab demonstrations and renders results.

const out = document.getElementById("out");

function show(obj) {
  out.textContent = typeof obj === "string" ? obj : JSON.stringify(obj, null, 2);
}

function send(msg) {
  return new Promise((resolve) => chrome.runtime.sendMessage(msg, resolve));
}

// A · Localhost access
document.querySelectorAll("button[data-fetch]").forEach((btn) => {
  btn.addEventListener("click", async () => {
    show(`Fetching ${btn.dataset.fetch} ...`);
    show(await send({ cmd: "fetchLab", origin: btn.dataset.fetch }));
  });
});

// B · Browser context — read the active tab URL (extension permission:
// "tabs"/"activeTab"), which an ordinary page cannot do for other tabs.
document.getElementById("tabContext").addEventListener("click", async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const inScope =
    tab?.url?.startsWith("http://localhost") ||
    tab?.url?.startsWith("http://browsedinternals.htb");
  show({
    note:
      "Extension sees the tab URL/title via the tabs API. " +
      "A normal webpage's own JS can only see its own location, not other tabs.",
    tabUrl: tab?.url,
    tabTitle: tab?.title,
    inLabScope: Boolean(inScope),
    contentScriptRuns: Boolean(inScope)
  });
});

// C · Synthetic request (built + logged, never transmitted)
document.getElementById("demoRequest").addEventListener("click", async () => {
  show(await send({ cmd: "demoRequest" }));
});

// D · Upload the stored log as a .txt file to the lab's upload endpoint.
document.getElementById("uploadResults").addEventListener("click", async () => {
  show("Uploading results to http://localhost/testupload ...");
  show(await send({ cmd: "uploadResults" }));
});

// E · Monitoring log
document.getElementById("showLog").addEventListener("click", async () => {
  const res = await send({ cmd: "getLog" });
  show(res.ok ? res.log.slice(-25) : res);
});
document.getElementById("clearLog").addEventListener("click", async () => {
  await send({ cmd: "clearLog" });
  show("Log cleared.");
});

// Open the full HTML results page in a new tab.
document.getElementById("openResults").addEventListener("click", () => {
  chrome.tabs.create({ url: chrome.runtime.getURL("results.html") });
});
