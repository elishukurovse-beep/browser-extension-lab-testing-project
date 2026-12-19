// results.js — renders the stored monitoring log as a full HTML page.
// Reads chrome.storage.local only; transmits nothing. Safe DOM rendering
// (textContent, no innerHTML) so logged page data can't inject markup.

const LOG_KEY = "lab_event_log";

function el(tag, text, cls) {
  const n = document.createElement(tag);
  if (text != null) n.textContent = text;
  if (cls) n.className = cls;
  return n;
}

async function getLog() {
  const { [LOG_KEY]: log = [] } = await chrome.storage.local.get(LOG_KEY);
  return log;
}

function renderStats(log) {
  const box = document.getElementById("stats");
  box.textContent = "";
  const byType = {};
  for (const e of log) byType[e.type] = (byType[e.type] || 0) + 1;

  const cards = [["Total events", log.length], ...Object.entries(byType)];
  for (const [label, count] of cards) {
    const stat = el("div", null, "stat");
    stat.append(el("div", String(count), "n"), el("div", label, "l"));
    box.append(stat);
  }
}

function renderTable(log) {
  const host = document.getElementById("table");
  host.textContent = "";

  if (!log.length) {
    host.append(el("div", "No events logged yet. Use the popup buttons on a lab page, then Refresh.", "empty"));
    return;
  }

  const table = el("table");
  const thead = el("thead");
  const htr = el("tr");
  ["Time", "Type", "Details"].forEach((h) => htr.append(el("th", h)));
  thead.append(htr);
  table.append(thead);

  const tbody = el("tbody");
  // Newest first.
  for (const e of [...log].reverse()) {
    const { ts, type, ...rest } = e;
    const tr = el("tr");
    tr.append(el("td", ts, "ts"));
    tr.append(el("td", type, "type"));
    const td = el("td");
    td.append(el("pre", JSON.stringify(rest, null, 2)));
    tr.append(td);
    tbody.append(tr);
  }
  table.append(tbody);
  host.append(table);
}

async function render() {
  const log = await getLog();
  renderStats(log);
  renderTable(log);
}

document.getElementById("refresh").addEventListener("click", render);

document.getElementById("clear").addEventListener("click", async () => {
  await chrome.storage.local.set({ [LOG_KEY]: [] });
  render();
});

document.getElementById("exportJson").addEventListener("click", async () => {
  const log = await getLog();
  const blob = new Blob([JSON.stringify(log, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "lab-inspector-log.json";
  a.click();
  URL.revokeObjectURL(url);
});

// Re-render live when the log changes (e.g. new event from the popup/content).
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes[LOG_KEY]) render();
});

render();
