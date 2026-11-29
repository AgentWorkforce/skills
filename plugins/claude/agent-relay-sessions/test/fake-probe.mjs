#!/usr/bin/env node
// Test double for agent-relay-probe. State lives in FAKE_PROBE_DIR.
//   running     core is up            signed_in  account signed in
//   registered.<id>  agent registered deny       approval is refused
//   hold        setup --wait blocks until "approve" exists
import fs from "node:fs";
import path from "node:path";

const dir = process.env.FAKE_PROBE_DIR;
const args = process.argv.slice(2);
const has = (f) => fs.existsSync(path.join(dir, f));
const touch = (f, v = "1") => fs.writeFileSync(path.join(dir, f), v);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.appendFileSync(path.join(dir, "calls.log"), JSON.stringify({ args, ssl: process.env.SSL_CERT_FILE ?? null }) + "\n");
const out = (o) => process.stdout.write(JSON.stringify(o) + "\n");

async function main() {
  if (args[0] === "serve") {
    await sleep(Number(process.env.FAKE_SERVE_DELAY_MS || 0));
    touch("running");
    return 0;
  }
  if (args[0] === "call" && args[1] === "status.get") {
    if (!has("running")) return 1;
    const signed = has("signed_in");
    out({ ok: true, data: { account: { state: signed ? "signed_in" : "signed_out" }, workspace: { verification: signed ? "verified" : "none" } } });
    return 0;
  }
  if (args[0] === "setup") {
    if (args.includes("--enrollment-key-file")) {
      const key = fs.readFileSync(0, "utf8");
      if (key.trim() === "good-key") touch("signed_in");
      out({ event: has("signed_in") ? "signed_in" : "error" });
      return has("signed_in") ? 0 : 1;
    }
    if (args.includes("--wait")) {
      while (has("hold") && !has("approve")) await sleep(100);
      if (!has("deny")) touch("signed_in");
      out({ event: has("signed_in") ? "signed_in" : "expired", message: "code expired" });
      return has("signed_in") ? 0 : 1;
    }
    out({ event: "approval_required", user_code: "ABCD-EFGH", verification_url_complete: "https://agentrelay.com/cloud/device?code=ABCD-EFGH" });
    return 0;
  }
  if (args[0] === "call" && args[1] === "sessions.list") {
    const ids = String(process.env.FAKE_SESSION || "").split(",").filter(Boolean);
    out({ ok: true, data: { sessions: ids.map((id) => ({ target: { kind: "claude-terminal", id }, live: true })) } });
    return 0;
  }
  if (args[0] === "call" && args[1] === "agents.register") {
    const p = JSON.parse(args[args.indexOf("--params") + 1]);
    const mark = `registered.${p.target.id}`;
    if (has(mark)) {
      out({ ok: false, error: { code: "already_registered", message: "already registered" } });
      return 1;
    }
    touch(mark);
    out({ ok: true, data: { name: p.name, address: `${p.name}@vm-test` } });
    return 0;
  }
  return 2;
}

process.exitCode = await main();
