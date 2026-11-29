#!/usr/bin/env node
// Test double for agent-relay-probe. State lives in FAKE_PROBE_DIR.
import fs from "node:fs";
import path from "node:path";

const dir = process.env.FAKE_PROBE_DIR;
const args = process.argv.slice(2);
const has = (f) => fs.existsSync(path.join(dir, f));
const touch = (f, v = "1") => fs.writeFileSync(path.join(dir, f), v);
fs.appendFileSync(
  path.join(dir, "calls.log"),
  JSON.stringify({ args, ssl: process.env.SSL_CERT_FILE ?? null }) + "\n",
);
const out = (o) => process.stdout.write(JSON.stringify(o) + "\n");

if (args[0] === "serve") {
  touch("running");
  process.exit(0);
}
if (args[0] === "call" && args[1] === "status.get") {
  if (!has("running")) process.exit(1);
  out({
    ok: true,
    data: {
      account: { state: has("signed_in") ? "signed_in" : "signed_out" },
      workspace: { verification: has("signed_in") ? "verified" : "none" },
    },
  });
  process.exit(0);
}
if (args[0] === "setup") {
  if (args.includes("--enrollment-key-file")) {
    const key = fs.readFileSync(0, "utf8");
    if (key.trim() === "good-key") touch("signed_in");
    out({ event: has("signed_in") ? "signed_in" : "error" });
    process.exit(has("signed_in") ? 0 : 1);
  }
  if (args.includes("--wait")) {
    if (!has("deny")) touch("signed_in");
    out({ event: has("signed_in") ? "signed_in" : "expired", message: "code expired" });
    process.exit(has("signed_in") ? 0 : 1);
  }
  out({ event: "approval_required", user_code: "ABCD-EFGH", verification_url_complete: "https://agentrelay.com/cloud/device?code=ABCD-EFGH" });
  process.exit(0);
}
if (args[0] === "call" && args[1] === "sessions.list") {
  out({ ok: true, data: { sessions: [{ target: { kind: "claude-terminal", id: process.env.FAKE_SESSION }, live: true }] } });
  process.exit(0);
}
if (args[0] === "call" && args[1] === "agents.register") {
  const p = JSON.parse(args[args.indexOf("--params") + 1]);
  if (has("registered")) {
    out({ ok: false, error: { code: "already_registered", message: "already registered" } });
    process.exit(1);
  }
  touch("registered");
  out({ ok: true, data: { name: p.name, address: `${p.name}@vm-test` } });
  process.exit(0);
}
process.exit(2);
