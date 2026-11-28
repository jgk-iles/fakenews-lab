const fs = require("fs");
const path = require("path");

/**
 * Accounts the simulator has created, so the "returning" persona can sign
 * back in to them. One JSON object per line; appends from parallel Artillery
 * workers don't interleave. The latest line for an email wins.
 */
const FILE = path.join(__dirname, "..", ".state", "accounts.jsonl");

function save(account) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.appendFileSync(FILE, JSON.stringify({ ...account, at: new Date().toISOString() }) + "\n");
}

function all() {
  if (!fs.existsSync(FILE)) return [];
  const byEmail = new Map();
  for (const line of fs.readFileSync(FILE, "utf8").split("\n")) {
    if (!line.trim()) continue;
    try {
      const a = JSON.parse(line);
      byEmail.set(a.email, { ...byEmail.get(a.email), ...a });
    } catch {
      // a torn line from a killed run; skip it
    }
  }
  return [...byEmail.values()].filter((a) => !a.deleted);
}

function pickRandom() {
  const list = all();
  return list.length ? list[Math.floor(Math.random() * list.length)] : null;
}

function clear() {
  if (fs.existsSync(FILE)) fs.unlinkSync(FILE);
}

module.exports = { save, all, pickRandom, clear, FILE };
