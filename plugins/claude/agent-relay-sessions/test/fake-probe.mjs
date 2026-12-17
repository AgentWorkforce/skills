#!/usr/bin/env node
// Test double for agent-relay-probe. State lives in FAKE_PROBE_DIR.
//   running     core is up            signed_in  account signed in
//   registered.<name>  agent registered  deny     approval is refused
//   hold        setup --wait blocks until "approve" exists
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const dir = process.env.FAKE_PROBE_DIR;
const args = process.argv.slice(2);
const has = (f) => fs.existsSync(path.join(dir, f));
const touch = (f, v = "1") => fs.writeFileSync(path.join(dir, f), v);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.appendFileSync(path.join(dir, "calls.log"), JSON.stringify({ args, ssl: process.env.SSL_CERT_FILE ?? null }) + "\n");
const pgid = (pid) => execFileSync("ps", ["-o", "pgid=", "-p", String(pid)], { encoding: "utf8" }).trim();
const out = (o) => process.stdout.write(JSON.stringify(o) + "\n");

async function main() {
  if (args[0] === "serve") {
    await sleep(Number(process.env.FAKE_SERVE_DELAY_MS || 0));
    touch("running");
    if (process.env.FAKE_SERVE_STAY) {
      // Stay up like a real core; going down takes "running" with it.
      process.on("SIGTERM", () => {
        fs.rmSync(path.join(dir, "running"), { force: true });
        process.exit(0);
      });
      setInterval(() => {}, 1 << 30);
      await new Promise(() => {});
    }
    return 0;
  }
  if (args[0] === "call" && args[1] === "status.get") {
    if (!has("running")) return 1;
    const signed = has("signed_in");
    // Shape seen from a real core in claude.ai/code (2026-11-29).
    const preparing = signed && has("preparing");
    out({
      ok: true,
      result: {
        account: { state: signed ? "signed_in" : "signed_out", phase: preparing ? "preparing_local_sessions" : null, progress: null, action: null, error: null, auth_health: signed && !preparing ? "ready" : null },
        workspace: { state: "found", verification: signed ? "verified" : "none" },
      },
    });
    return 0;
  }
  if (args[0] === "setup" && args.includes("--help")) {
    // FAKE_BINDS=1: a probe that has --web-session-id.
    process.stdout.write(`Usage: agent-relay-probe setup [--workspace <UUID>]${process.env.FAKE_BINDS ? " [--web-session-id <cse_...>]" : ""} [--sharing <mode>] --json --non-interactive [--wait] [--timeout <s>]\n`);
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
    // FAKE_BINDS_FROM_ENV=1: a probe that binds from CLAUDE_CODE_REMOTE_SESSION_ID
    // itself, without the flag (its documented env fallback).
    const fromEnv = process.env.FAKE_BINDS_FROM_ENV && /^cse_[A-Za-z0-9]{8,64}$/.test(process.env.CLAUDE_CODE_REMOTE_SESSION_ID || "");
    const bound = (args.includes("--web-session-id") || fromEnv) && process.env.FAKE_BIND_REPORT !== "0";
    // The probe's surface (relay#2329): web_session_bound is always present;
    // web_session is a hash, only when bound.
    out({
      event: "approval_required",
      user_code: "ABCD-EFGH",
      verification_url: "https://agentrelay.com/cloud/device",
      verification_url_complete: "https://agentrelay.com/cloud/device?code=ABCD-EFGH",
      poll_after_seconds: 5,
      web_session_bound: bound,
      ...(bound ? { web_session: "sha256:0123456789ab" } : {}),
    });
    return 0;
  }
  if (args[0] === "register") {
    if (process.env.FAKE_REGISTER_HANG_MS) await sleep(Number(process.env.FAKE_REGISTER_HANG_MS));
    // The real core identifies the session by process ancestry and refuses a
    // detached caller. Here: refuse a caller outside the test runner's
    // process group (the worker is detached into its own group).
    const want = process.env.FAKE_CLAUDE_PGID;
    if (want && pgid(process.pid) !== want) {
      out({ ok: false, error: { code: "not_a_relay_session", message: "This command is not running inside a supported live Agent Relay session." } });
      return 1;
    }
    if (!has("signed_in") || has("preparing")) {
      out({ ok: false, error: { code: "not_signed_in", message: "Sign in first." } });
      return 1;
    }
    const name = args[args.indexOf("--name") + 1];
    const mark = `registered.${name}`;
    const already = has(mark);
    touch(mark);
    out({ ok: true, data: { address: `${name}@vm-test`, already_registered: already, direct_delivery: true, mcp: "agent-relay-sessions", name, session_id: process.env.FAKE_SESSION } });
    return 0;
  }
  return 2;
}

process.exitCode = await main();
