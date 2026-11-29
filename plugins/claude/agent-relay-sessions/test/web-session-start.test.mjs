import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import net from "node:net";
import { agentName, archName, coreEnv, expectedSha, pickSession, readStatus, resolveSocket } from "../hooks/web-session-start.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const HOOK = path.join(here, "..", "hooks", "web-session-start.mjs");
const FAKE = path.join(here, "fake-probe.mjs");
const SESSION = "6f1c2d3e-0000-4000-8000-000000000001";

function sandbox(extra = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "ar-web-"));
  const fake = path.join(root, "fake");
  fs.mkdirSync(fake);
  return {
    root,
    fake,
    env: {
      PATH: process.env.PATH,
      HOME: path.join(root, "home"),
      CLAUDE_CODE_REMOTE: "true",
      CLAUDE_CODE_REMOTE_SESSION_ID: "cse_01D7PTH7QDABCDEF",
      AGENT_RELAY_PROBE: FAKE,
      FAKE_PROBE_DIR: fake,
      FAKE_SESSION: SESSION,
      SSL_CERT_FILE: "/etc/proxy-ca.pem",
      AGENT_RELAY_WEB_HOOK_WAIT_MS: "15000",
      AGENT_RELAY_WEB_LIST_WAIT_MS: "3000",
      ...extra,
    },
  };
}

function runHook(env, input = { session_id: SESSION, hook_event_name: "SessionStart" }) {
  const r = spawnSync(process.execPath, [HOOK], { env, input: JSON.stringify(input), encoding: "utf8", timeout: 30000 });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.trim() ? JSON.parse(r.stdout).hookSpecificOutput.additionalContext : "";
}

function calls(fake) {
  return fs
    .readFileSync(path.join(fake, "calls.log"), "utf8")
    .trim()
    .split("\n")
    .map((l) => JSON.parse(l));
}

function sessionState(s, id) {
  try {
    return JSON.parse(fs.readFileSync(path.join(s.env.HOME, ".cache", "agent-relay-web", "sessions", `${id}.json`), "utf8"));
  } catch {
    return null;
  }
}

function status(s, ...args) {
  return spawnSync(process.execPath, [HOOK, "--status", ...args], { env: s.env, encoding: "utf8", timeout: 30000 }).stdout;
}

// Run the hook, then wait until this session is registered (the fake approves
// a device code at once) and return the session's status text.
async function settle(s, input) {
  runHook(s.env, input);
  const id = input?.session_id ?? SESSION;
  assert.ok(await waitFor(() => ["registered", "error"].includes(sessionState(s, id)?.phase)), "session settles");
  return status(s, "--session", id);
}

async function waitFor(fn, ms = 15000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (fn()) return true;
    await new Promise((r) => setTimeout(r, 100));
  }
  return false;
}

test("helpers", () => {
  assert.equal(agentName("cse_01D7PTH7QDXYZ"), "claude-web-01d7pth7qd");
  assert.equal(agentName(undefined), null);
  assert.equal(archName("x64"), "x64");
  assert.equal(archName("arm64"), "arm64");
  assert.equal(archName("ia32"), null);
  const e = coreEnv({ SSL_CERT_FILE: "a", SSL_CERT_DIR: "b", KEEP: "c" });
  assert.deepEqual(e, { KEEP: "c" });
  const hex = "a".repeat(64);
  assert.equal(expectedSha(`${hex}  AgentRelay-Linux-x64-probe.tar.gz\n`, "AgentRelay-Linux-x64-probe.tar.gz"), hex);
  assert.equal(expectedSha(`${hex}  other.tar.gz\n`, "AgentRelay-Linux-x64-probe.tar.gz"), null);
  assert.deepEqual(readStatus({ data: { account: { state: "signed_in" }, workspace: { verification: "verified" } } }), {
    signedIn: true,
    accountState: "signed_in",
    verification: "verified",
  });
  const list = { data: { sessions: [{ target: { kind: "claude-terminal", id: "x" }, live: true }, { target: { kind: "codex", id: "y" }, live: true }] } };
  assert.equal(pickSession(list, "x").target.id, "x");
  assert.equal(pickSession(list, "z"), null);
  assert.equal(pickSession(list, null).target.id, "x");
});

test("does nothing outside claude.ai/code", () => {
  const s = sandbox({ CLAUDE_CODE_REMOTE: "" });
  assert.equal(runHook(s.env), "");
  assert.equal(fs.existsSync(path.join(s.fake, "calls.log")), false);
});

test("dry run touches nothing", () => {
  const s = sandbox({ AGENT_RELAY_PROBE: "" });
  const r = spawnSync(process.execPath, [HOOK, "--dry-run"], { env: s.env, encoding: "utf8" });
  assert.equal(r.status, 0);
  assert.match(r.stdout, /claude-web-01d7pth7qd/);
  assert.match(r.stdout, /AgentRelay-Linux-(x64|arm64)-probe\.tar\.gz/);
  assert.equal(fs.existsSync(path.join(s.env.HOME, ".cache")), false);
});

test("device approval, then registration, then an idempotent rerun", async () => {
  const s = sandbox();
  const first = runHook(s.env);
  // The worker may finish approval within the hook wait (the fake approves at
  // once), so either message is valid here.
  assert.match(first, /ABCD-EFGH|registered as @claude-web-01d7pth7qd/);
  assert.doesNotMatch(first, /good-key|token/i);
  assert.ok(await waitFor(() => fs.existsSync(path.join(s.fake, `registered.${SESSION}`))));
  assert.ok(await waitFor(() => sessionState(s, SESSION)?.phase === "registered"));

  const log = calls(s.fake);
  assert.ok(log.every((c) => c.ssl === null), "SSL_CERT_FILE must be unset for every probe call");
  assert.ok(log.some((c) => c.args[0] === "serve" && c.args.includes("--headless")));
  const reg = log.find((c) => c.args[1] === "agents.register");
  const params = JSON.parse(reg.args[reg.args.indexOf("--params") + 1]);
  assert.deepEqual(params.target, { kind: "claude-terminal", id: SESSION });
  assert.equal(params.name, "claude-web-01d7pth7qd");

  const second = runHook(s.env);
  assert.match(second, /registered as @claude-web-01d7pth7qd \(address claude-web-01d7pth7qd@vm-test\)/);
  assert.match(second, /--reply-to/);
  const rerun = calls(s.fake).slice(log.length);
  assert.deepEqual(rerun.map((c) => c.args.join(" ")), ["call status.get"], "a registered session only checks its core");

  // The core died (same container): the hook starts it again and re-registers.
  fs.rmSync(path.join(s.fake, "running"));
  const revived = await settle(s);
  assert.match(revived, /registered as @claude-web-01d7pth7qd \(address claude-web-01d7pth7qd@vm-test\) \(already registered\)/);
  assert.ok(calls(s.fake).some((c, i) => i >= log.length && c.args[0] === "serve"));

  const status = spawnSync(process.execPath, [HOOK, "--status", "--session", SESSION], { env: s.env, encoding: "utf8" });
  assert.match(status.stdout, /registered as @claude-web-01d7pth7qd/);
});

test("a denied approval fails soft", async () => {
  const s = sandbox();
  fs.writeFileSync(path.join(s.fake, "deny"), "1");
  const out = runHook(s.env);
  assert.match(out, /ABCD-EFGH|Device approval did not complete/);
  const state = path.join(s.env.HOME, ".cache", "agent-relay-web", "state.json");
  assert.ok(await waitFor(() => JSON.parse(fs.readFileSync(state, "utf8")).phase === "error"));
  const again = spawnSync(process.execPath, [HOOK, "--status"], { env: s.env, encoding: "utf8" });
  assert.match(again.stdout, /Device approval did not complete/);
  assert.match(again.stdout, /hosted agent-relay-sessions MCP tools/);
});

test("enrollment key is read from a file and passed on stdin", async () => {
  const s = sandbox();
  const keyFile = path.join(s.root, "key");
  fs.writeFileSync(keyFile, "good-key\n");
  s.env.AGENT_RELAY_ENROLLMENT_KEY_FILE = keyFile;
  const out = runHook(s.env);
  assert.match(out, /registered as @claude-web-01d7pth7qd/);
  assert.doesNotMatch(out, /good-key/);
  const setup = calls(s.fake).find((c) => c.args[0] === "setup");
  assert.ok(setup.args.includes("--enrollment-key-file") && setup.args.includes("-"));
  assert.ok(!setup.args.join(" ").includes("good-key"));
});

test("downloads, verifies and caches the probe; refuses a bad checksum", async () => {
  const arch = archName();
  if (!arch) return;
  const s = sandbox({ AGENT_RELAY_PROBE: "" });
  const rel = path.join(s.root, "release");
  const tree = path.join(s.root, "tree", "agent_relay", "helpers");
  fs.mkdirSync(tree, { recursive: true });
  fs.mkdirSync(rel);
  fs.copyFileSync(FAKE, path.join(tree, "agent-relay-probe"));
  fs.chmodSync(path.join(tree, "agent-relay-probe"), 0o755);
  const asset = `AgentRelay-Linux-${arch}-probe.tar.gz`;
  const tar = spawnSync("tar", ["-czf", path.join(rel, asset), "-C", path.join(s.root, "tree"), "agent_relay"]);
  assert.equal(tar.status, 0);

  // Bad checksum first.
  fs.writeFileSync(path.join(rel, `${asset}.sha256`), `${"0".repeat(64)}  ${asset}\n`);
  s.env.AGENT_RELAY_RELEASE_BASE = `file://${rel}`;
  const bad = runHook(s.env);
  assert.match(bad, /Checksum mismatch/);

  const sum = createHash("sha256").update(fs.readFileSync(path.join(rel, asset))).digest("hex");
  fs.writeFileSync(path.join(rel, `${asset}.sha256`), `${sum}  ${asset}\n`);
  const good = await settle(s);
  assert.match(good, /registered as @claude-web-01d7pth7qd/);
  const cached = path.join(s.env.HOME, ".cache", "agent-relay-web", "probe", arch, "agent_relay", "helpers", "agent-relay-probe");
  assert.ok(fs.existsSync(cached));

  // A new session in the same container reuses the cached binary even when the
  // release is unreachable.
  fs.rmSync(rel, { recursive: true });
  const reuse = await settle(s, { session_id: SESSION, source: "resume" });
  assert.match(reuse, /registered/);
});

test("a core that lost its sign-in is not treated as healthy", async () => {
  const s = sandbox();
  assert.match(await settle(s), /registered as @claude-web-01d7pth7qd/);
  fs.rmSync(path.join(s.fake, "signed_in"));
  const before = calls(s.fake).length;
  const out = runHook(s.env);
  assert.match(out, /ABCD-EFGH|registered as/);
  assert.ok(calls(s.fake).slice(before).some((c) => c.args[0] === "setup"), "sign-in runs again");
  assert.ok(await waitFor(() => fs.existsSync(path.join(s.fake, "signed_in"))));
});

test("a second session queued during another's device approval is registered too", async () => {
  const other = "6f1c2d3e-0000-4000-8000-000000000002";
  const s = sandbox({ FAKE_SESSION: `${SESSION},${other}`, AGENT_RELAY_WEB_HOOK_WAIT_MS: "3000" });
  fs.writeFileSync(path.join(s.fake, "hold"), "1");
  assert.match(runHook(s.env), /ABCD-EFGH/);
  // The conversation is cleared while the worker waits for approval.
  assert.match(runHook(s.env, { session_id: other }), /ABCD-EFGH/);
  fs.writeFileSync(path.join(s.fake, "approve"), "1");
  assert.ok(await waitFor(() => sessionState(s, other)?.phase === "registered"));
  assert.ok(await waitFor(() => sessionState(s, SESSION)?.phase === "registered"));
  assert.match(status(s, "--session", other), /registered as @claude-web-01d7pth7qd/);
});

test("slow startup: the hook says to wait on --status, which then shows the code", async () => {
  const s = sandbox({ AGENT_RELAY_WEB_HOOK_WAIT_MS: "200", FAKE_SERVE_DELAY_MS: "1500" });
  fs.writeFileSync(path.join(s.fake, "hold"), "1");
  const out = runHook(s.env);
  assert.match(out, /setup is still running/);
  assert.match(out, new RegExp(`--status --session ${SESSION} --wait 120`));
  assert.match(status(s, "--session", SESSION, "--wait", "20"), /approve code ABCD-EFGH/);
  fs.writeFileSync(path.join(s.fake, "approve"), "1");
});

test("a changed cached probe is not run; it is downloaded again", async () => {
  const arch = archName();
  if (!arch) return;
  const s = sandbox({ AGENT_RELAY_PROBE: "" });
  const rel = path.join(s.root, "release");
  const tree = path.join(s.root, "tree", "agent_relay", "helpers");
  fs.mkdirSync(tree, { recursive: true });
  fs.mkdirSync(rel);
  fs.copyFileSync(FAKE, path.join(tree, "agent-relay-probe"));
  fs.chmodSync(path.join(tree, "agent-relay-probe"), 0o755);
  const asset = `AgentRelay-Linux-${arch}-probe.tar.gz`;
  spawnSync("tar", ["-czf", path.join(rel, asset), "-C", path.join(s.root, "tree"), "agent_relay"]);
  const sum = createHash("sha256").update(fs.readFileSync(path.join(rel, asset))).digest("hex");
  fs.writeFileSync(path.join(rel, `${asset}.sha256`), `${sum}  ${asset}\n`);
  s.env.AGENT_RELAY_RELEASE_BASE = `file://${rel}`;
  assert.match(await settle(s), /registered/);

  const cached = path.join(s.env.HOME, ".cache", "agent-relay-web", "probe", arch, "agent_relay", "helpers", "agent-relay-probe");
  const tampered = path.join(s.fake, "tampered-ran");
  fs.writeFileSync(cached, `#!/bin/sh\ntouch '${tampered}'\nexit 1\n`);
  const out = runHook(s.env);
  assert.match(out, /registered/);
  assert.equal(fs.existsSync(tampered), false, "the changed binary must never run");
  assert.equal(fs.readFileSync(cached, "utf8"), fs.readFileSync(FAKE, "utf8"), "the verified probe is restored");
});

test("the advertised socket is the one the core uses", async () => {
  const s = sandbox();
  const runtime = path.join(s.root, "rt");
  fs.mkdirSync(path.join(runtime, "agent-relay"), { recursive: true });
  const sock = path.join(runtime, "agent-relay", "relay.sock");
  const server = net.createServer().listen(sock);
  await new Promise((r) => server.once("listening", r));
  try {
    s.env.XDG_RUNTIME_DIR = runtime;
    const out = await settle(s);
    assert.match(out, new RegExp(`read --socket ${sock.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} `));
  } finally {
    server.close();
  }
  assert.equal(typeof resolveSocket(), "string");
});
