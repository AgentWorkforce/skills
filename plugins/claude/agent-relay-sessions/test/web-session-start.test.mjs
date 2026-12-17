import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  shownCode,
  reportsBound,
  supportsWebSessionId,
  webSessionId,
  procIdentity,
  PROBE_SHA256,
  PROBE_VERSION,
  agentName,
  archName,
  coreEnv,
  parseRegister,
  probeAsset,
  pushEnabled,
  readStatus,
  registerArgs,
} from "../hooks/web-session-start.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, "..");
const HOOK = path.join(ROOT, "hooks", "web-session-start.mjs");
const SH = path.join(ROOT, "hooks", "web-session-start.sh");
const HARNESS = path.join(here, "harness.mjs");
const FAKE = path.join(here, "fake-probe.mjs");
const SESSION = "6f1c2d3e-0000-4000-8000-000000000001";
// The test runner stands in for the Claude Code process: the fake probe only
// accepts `register` from its process group, as the core only accepts it from
// Claude's descendants.
const MY_PGID = execFileSync("ps", ["-o", "pgid=", "-p", String(process.pid)], { encoding: "utf8" }).trim();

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
      TEST_PROBE: FAKE,
      FAKE_PROBE_DIR: fake,
      FAKE_SESSION: SESSION,
      FAKE_CLAUDE_PGID: MY_PGID,
      SSL_CERT_FILE: "/etc/proxy-ca.pem",
      AGENT_RELAY_WEB_HOOK_WAIT_MS: "15000",
      ...extra,
    },
  };
}

function node(s, args, input) {
  const r = spawnSync(process.execPath, args, { env: s.env, input: input && JSON.stringify(input), encoding: "utf8", timeout: 30000 });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout;
}

const ctx = (stdout) => (stdout.trim() ? JSON.parse(stdout).hookSpecificOutput.additionalContext : "");

function runHook(s, input = { session_id: SESSION, hook_event_name: "SessionStart" }) {
  return ctx(node(s, [HARNESS], input));
}

function ensure(s, event = "UserPromptSubmit", id = SESSION, extraEnv = {}) {
  const t = { ...s, env: { ...s.env, ...extraEnv } };
  return ctx(node(t, [HARNESS, "--ensure"], { session_id: id, hook_event_name: event }));
}

const status = (s, ...args) => node(s, [HARNESS, "--status", ...args]);

function calls(fake) {
  try {
    return fs
      .readFileSync(path.join(fake, "calls.log"), "utf8")
      .trim()
      .split("\n")
      .map((l) => JSON.parse(l));
  } catch {
    return [];
  }
}

const cache = (s, ...p) => path.join(s.env.HOME, ".cache", "agent-relay-web", ...p);
const readJson = (f) => {
  try {
    return JSON.parse(fs.readFileSync(f, "utf8"));
  } catch {
    return null;
  }
};
const container = (s) => readJson(cache(s, "state.json"));
const session = (s, id = SESSION) => readJson(cache(s, "sessions", `${id}.json`));

// SessionStart, then (the fake approves at once) the prompt hook that
// registers after approval; returns the session's status text.
async function settle(s, input) {
  runHook(s, input);
  const id = input?.session_id ?? SESSION;
  assert.ok(await waitFor(() => ["ready", "error"].includes(container(s)?.phase)), "container settles");
  if (session(s, id)?.phase !== "registered") ensure(s, "Stop", id);
  return status(s, "--session", id);
}

function ensureAsync(s, event, extraEnv = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [HARNESS, "--ensure"], { env: { ...s.env, ...extraEnv } });
    let buf = "";
    child.stdout.on("data", (c) => (buf += c));
    child.on("error", reject);
    child.on("close", () => resolve(ctx(buf)));
    child.stdin.end(JSON.stringify({ session_id: SESSION, hook_event_name: event }));
  });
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
  assert.deepEqual(coreEnv({ SSL_CERT_FILE: "a", SSL_CERT_DIR: "b", KEEP: "c" }), { KEEP: "c" });
  // The shape a ready core returned in claude.ai/code.
  const real = { result: { account: { state: "signed_in", phase: null, progress: null, action: null, error: null, auth_health: "ready" }, workspace: { state: "found", verification: "verified" } } };
  assert.deepEqual(readStatus(real), {
    signedIn: true,
    accountState: "signed_in",
    verification: "verified",
    phase: null,
    authHealth: "ready",
    ready: true,
  });
  const prep = { result: { account: { state: "signed_in", phase: "preparing_local_sessions", auth_health: null } } };
  assert.equal(readStatus(prep).ready, false);
  assert.equal(readStatus({ result: { account: { state: "signed_in", phase: null, auth_health: "refreshing" } } }).ready, false);
  assert.equal(readStatus({ data: { account: { state: "signed_in" } } }).ready, true, "older cores without the fields");
  assert.equal(pushEnabled({}), true);
  assert.equal(pushEnabled({ CLAUDE_PLUGIN_OPTION_PUSH_DELIVERY: "true" }), true);
  assert.equal(pushEnabled({ CLAUDE_PLUGIN_OPTION_PUSH_DELIVERY: "false" }), false);
  assert.deepEqual(registerArgs("/s.sock", "n", "d"), ["register", "--socket", "/s.sock", "--name", "n", "--description", "d", "--mcp", "agent-relay-sessions", "--json"]);
  const ok = parseRegister({ status: 0, stderr: "", json: { ok: true, data: { address: "n@vm", already_registered: true, direct_delivery: true, name: "n", session_id: "u" } } });
  assert.deepEqual(ok, { ok: true, reg: { name: "n", address: "n@vm", already: true, direct_delivery: true, relay_session_id: "u" } });
  const refused = parseRegister({ status: 1, stderr: "", json: { error: { code: "not_a_relay_session", message: "nope" } } });
  assert.deepEqual(refused, { ok: false, code: "not_a_relay_session", message: "nope" });
});

test("the probe is pinned in source", () => {
  assert.match(PROBE_VERSION, /^\d{4}\.\d{1,2}\.\d{1,2}$/);
  assert.match(PROBE_SHA256.x64, /^[0-9a-f]{64}$/);
  assert.match(PROBE_SHA256.arm64, /^[0-9a-f]{64}$/);
  assert.equal(probeAsset("x64"), `AgentRelay-${PROBE_VERSION}-Linux-x64-probe.tar.gz`);
  const src = fs.readFileSync(HOOK, "utf8");
  assert.doesNotMatch(src, /releases\/latest/);
  assert.doesNotMatch(src, /\.sha256[`"']/, "no checksum file is fetched");
  assert.doesNotMatch(src, /env\.AGENT_RELAY_PROBE\b|env\.AGENT_RELAY_RELEASE_BASE\b/, "no env override of the binary or release");
});

test("the shell entrypoint does nothing outside claude.ai/code", () => {
  const s = sandbox({ CLAUDE_CODE_REMOTE: "" });
  const r = spawnSync(SH, [], { env: { ...s.env, CLAUDE_PLUGIN_ROOT: ROOT }, input: "{}", encoding: "utf8" });
  assert.equal(r.status, 0);
  assert.equal(r.stdout, "");
  assert.equal(fs.existsSync(path.join(s.env.HOME, ".cache")), false);
});

test("the shell entrypoint runs the hook, which ignores test overrides in the environment", () => {
  const s = sandbox({ AGENT_RELAY_PROBE: FAKE, CLAUDE_PLUGIN_OPTION_PUSH_DELIVERY: "false" });
  const r = spawnSync(SH, [], { env: { ...s.env, CLAUDE_PLUGIN_ROOT: ROOT }, input: JSON.stringify({ session_id: SESSION }), encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  assert.match(ctx(r.stdout), /turned off in this plugin's settings/);
  assert.deepEqual(calls(s.fake), [], "nothing downloaded or started when push_delivery is off");
  const dry = spawnSync(SH, ["--dry-run"], { env: { ...s.env, CLAUDE_PLUGIN_ROOT: ROOT, CLAUDE_PLUGIN_OPTION_PUSH_DELIVERY: "" }, encoding: "utf8" });
  const v = PROBE_VERSION.replace(/\./g, "\\.");
  assert.match(dry.stdout, new RegExp(`releases/download/v${v}/AgentRelay-${v}-Linux-`));
  assert.match(dry.stdout, /pinned in source/);
  assert.doesNotMatch(dry.stdout, /fake-probe/);
});

test("dry run touches nothing", () => {
  const s = sandbox();
  const out = node(s, [HOOK, "--dry-run"]);
  assert.match(out, /claude-web-01d7pth7qd/);
  assert.match(out, /--mcp agent-relay-sessions --json/);
  assert.match(out, /no --workspace: the device approval decides the workspace/);
  assert.equal(fs.existsSync(path.join(s.env.HOME, ".cache")), false);
});

test("device approval, then registration from the hook process, then an idempotent rerun", async () => {
  const s = sandbox();
  const first = runHook(s);
  assert.match(first, /ABCD-EFGH|registered as @claude-web-01d7pth7qd/);
  assert.doesNotMatch(first, /token/i);
  assert.ok(await waitFor(() => container(s)?.phase === "ready"));
  if (session(s)?.phase !== "registered") ensure(s);
  assert.equal(session(s)?.phase, "registered");

  const log = calls(s.fake);
  assert.ok(log.every((c) => c.ssl === null), "SSL_CERT_FILE must be unset for every probe call");
  assert.ok(log.some((c) => c.args[0] === "serve" && c.args.includes("--headless")));
  const reg = log.find((c) => c.args[0] === "register");
  assert.equal(reg.args[reg.args.indexOf("--name") + 1], "claude-web-01d7pth7qd");

  const second = runHook(s);
  assert.match(second, /registered as @claude-web-01d7pth7qd \(address claude-web-01d7pth7qd@vm-test\)/);
  assert.match(second, /--reply-to/);
  assert.deepEqual(
    calls(s.fake).slice(log.length).map((c) => c.args.join(" ")),
    ["call status.get"],
    "a registered session only checks its core",
  );
  assert.equal(ensure(s), "", "a registered session's prompt hook is a no-op");

  // The core died (same container): the hook starts it again and re-registers.
  fs.rmSync(path.join(s.fake, "running"));
  const revived = runHook(s);
  assert.match(revived, /registered as @claude-web-01d7pth7qd \(address claude-web-01d7pth7qd@vm-test\) \(already registered\)/);
  assert.match(status(s, "--session", SESSION), /registered as @claude-web-01d7pth7qd/);
});

test("the detached worker never registers; the core refuses it", async () => {
  const s = sandbox({ AGENT_RELAY_WEB_HOOK_WAIT_MS: "0" });
  fs.writeFileSync(path.join(s.fake, "hold"), "1");
  runHook(s);
  assert.ok(await waitFor(() => container(s)?.phase === "approval_required"));
  fs.writeFileSync(path.join(s.fake, "approve"), "1");
  assert.ok(await waitFor(() => container(s)?.phase === "ready"));
  assert.equal(calls(s.fake).filter((c) => c.args[0] === "register").length, 0, "the worker made no register call");
  assert.notEqual(session(s)?.phase, "registered");

  // A detached caller is refused, as in the container (setsid -> not_a_relay_session).
  const script = `require("child_process").spawn(process.execPath, [${JSON.stringify(HARNESS)}, "--register", "--session", ${JSON.stringify(SESSION)}], { detached: true, stdio: "ignore", env: process.env }).unref()`;
  assert.equal(spawnSync(process.execPath, ["-e", script], { env: s.env }).status, 0);
  assert.ok(await waitFor(() => session(s)?.phase === "unregistered" && /not inside the Claude Code session/.test(session(s)?.error || "")));

  // The next prompt (a Claude child) registers it and tells the agent.
  const out = ensure(s, "UserPromptSubmit");
  assert.match(out, /registered as @claude-web-01d7pth7qd/);
  assert.equal(session(s)?.phase, "registered");
});

test("approval that outlasts the hook: a Stop hook registers silently after approval", async () => {
  const s = sandbox({ AGENT_RELAY_WEB_HOOK_WAIT_MS: "3000" });
  fs.writeFileSync(path.join(s.fake, "hold"), "1");
  assert.match(runHook(s), /approve code ABCD-EFGH/);
  assert.equal(ensure(s, "Stop"), "", "no-op while approval is pending");
  fs.writeFileSync(path.join(s.fake, "approve"), "1");
  assert.ok(await waitFor(() => container(s)?.phase === "ready"));
  assert.equal(ensure(s, "Stop"), "", "Stop prints nothing");
  assert.equal(session(s)?.phase, "registered");
  // Claude was not told during Stop, so the next prompt announces it, once.
  assert.match(ensure(s, "UserPromptSubmit"), /registered as @claude-web-01d7pth7qd/);
  assert.equal(ensure(s, "UserPromptSubmit"), "");
});

test("slow startup: the hook points at --register --wait, which registers from the agent's shell", async () => {
  const s = sandbox({ AGENT_RELAY_WEB_HOOK_WAIT_MS: "200", FAKE_SERVE_DELAY_MS: "1500" });
  const out = runHook(s);
  assert.match(out, /setup is still running/);
  assert.match(out, new RegExp(`--register --session ${SESSION} --wait 120`));
  // It returns at the first settled state: the code (shown to the person) or,
  // once approved, the registration. The fake approves at once, so a second
  // run after a code always registers.
  let r = node(s, [HARNESS, "--register", "--session", SESSION, "--wait", "20"]);
  if (/approve code ABCD-EFGH/.test(r)) {
    assert.ok(await waitFor(() => container(s)?.phase === "ready"));
    r = node(s, [HARNESS, "--register", "--session", SESSION, "--wait", "20"]);
  }
  assert.match(r, /registered as @claude-web-01d7pth7qd/);
});

test("a second session started during another's approval registers on its own", async () => {
  const other = "6f1c2d3e-0000-4000-8000-000000000002";
  const s = sandbox({ AGENT_RELAY_WEB_HOOK_WAIT_MS: "2000" });
  fs.writeFileSync(path.join(s.fake, "hold"), "1");
  assert.match(runHook(s), /ABCD-EFGH/);
  assert.match(runHook(s, { session_id: other }), /ABCD-EFGH/);
  fs.writeFileSync(path.join(s.fake, "approve"), "1");
  assert.ok(await waitFor(() => container(s)?.phase === "ready"));
  // The core identifies the caller's own Claude session; the fake reports
  // the second session for this call.
  assert.match(ensure(s, "UserPromptSubmit", other, { FAKE_SESSION: other }), /registered as/);
  assert.equal(session(s, other)?.phase, "registered");
  assert.equal(session(s, other)?.relay_session_id, other);
});

test("a denied approval fails soft", async () => {
  const s = sandbox();
  fs.writeFileSync(path.join(s.fake, "deny"), "1");
  const out = runHook(s);
  assert.match(out, /ABCD-EFGH|Device approval did not complete/);
  assert.ok(await waitFor(() => container(s)?.phase === "error"));
  const again = status(s);
  assert.match(again, /Device approval did not complete/);
  assert.match(again, /hosted agent-relay-sessions MCP tools/);
});

test("a core that lost its sign-in is not treated as healthy", async () => {
  const s = sandbox();
  runHook(s);
  assert.ok(await waitFor(() => container(s)?.phase === "ready"));
  ensure(s);
  assert.equal(session(s)?.phase, "registered");
  fs.rmSync(path.join(s.fake, "signed_in"));
  const before = calls(s.fake).length;
  runHook(s);
  assert.ok(calls(s.fake).slice(before).some((c) => c.args[0] === "setup"), "sign-in runs again");
  assert.ok(await waitFor(() => fs.existsSync(path.join(s.fake, "signed_in"))));
});

test("enrollment key is read from a file and passed on stdin", async () => {
  const s = sandbox();
  const keyFile = path.join(s.root, "key");
  fs.writeFileSync(keyFile, "good-key\n");
  s.env.AGENT_RELAY_ENROLLMENT_KEY_FILE = keyFile;
  const out = runHook(s);
  assert.match(out, /registered as @claude-web-01d7pth7qd/);
  assert.doesNotMatch(out, /good-key/);
  const setup = calls(s.fake).find((c) => c.args[0] === "setup");
  assert.ok(setup.args.includes("--enrollment-key-file") && setup.args.includes("-"));
  assert.ok(!setup.args.join(" ").includes("good-key"));
});

function release(s) {
  const arch = archName();
  const rel = path.join(s.root, "release");
  const tree = path.join(s.root, "tree", "agent_relay", "helpers");
  fs.mkdirSync(tree, { recursive: true });
  fs.mkdirSync(rel, { recursive: true });
  fs.copyFileSync(FAKE, path.join(tree, "agent-relay-probe"));
  fs.chmodSync(path.join(tree, "agent-relay-probe"), 0o755);
  const asset = probeAsset(arch);
  assert.equal(spawnSync("tar", ["-czf", path.join(rel, asset), "-C", path.join(s.root, "tree"), "agent_relay"]).status, 0);
  const sum = createHash("sha256").update(fs.readFileSync(path.join(rel, asset))).digest("hex");
  delete s.env.TEST_PROBE;
  s.env.TEST_RELEASE_BASE = `file://${rel}`;
  return { arch, rel, sum, cached: cache(s, "probe", arch, "agent_relay", "helpers", "agent-relay-probe") };
}

test("downloads, verifies against the pinned digest and caches the probe", async () => {
  if (!archName()) return;
  const s = sandbox();
  const { arch, rel, sum, cached } = release(s);

  // A tarball that does not match the pinned digest is refused.
  s.env.TEST_DIGESTS = JSON.stringify({ [arch]: "0".repeat(64) });
  assert.match(runHook(s), /Checksum mismatch .*refusing to install/);
  assert.equal(fs.existsSync(cached), false);

  s.env.TEST_DIGESTS = JSON.stringify({ [arch]: sum });
  assert.match(await settle(s), /registered as @claude-web-01d7pth7qd/);
  assert.ok(fs.existsSync(cached));

  // A new session in the same container reuses the cached binary even when the
  // release is unreachable.
  fs.rmSync(rel, { recursive: true });
  assert.match(runHook(s, { session_id: SESSION, source: "resume" }), /registered/);

  // A cache verified for another pinned digest is not used.
  s.env.TEST_DIGESTS = JSON.stringify({ [arch]: "1".repeat(64) });
  fs.rmSync(path.join(s.fake, "running"));
  assert.match(runHook(s), /Download of .* failed|cannot reach/);
});

test("a changed cached probe is not run; it is downloaded again", async () => {
  if (!archName()) return;
  const s = sandbox();
  const { arch, sum, cached } = release(s);
  s.env.TEST_DIGESTS = JSON.stringify({ [arch]: sum });
  assert.match(await settle(s), /registered/);

  const tampered = path.join(s.fake, "tampered-ran");
  fs.writeFileSync(cached, `#!/bin/sh\ntouch '${tampered}'\nexit 1\n`);
  assert.match(runHook(s), /registered/);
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
    const esc = sock.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    assert.match(out, new RegExp(`read --socket ${esc} `));
    const reg = calls(s.fake).find((c) => c.args[0] === "register");
    assert.equal(reg.args[reg.args.indexOf("--socket") + 1], sock);
  } finally {
    server.close();
  }
});

test("a registration for a different Claude session is not accepted", async () => {
  const s = sandbox({ FAKE_SESSION: "6f1c2d3e-0000-4000-8000-0000000000ff" });
  runHook(s);
  assert.ok(await waitFor(() => container(s)?.phase === "ready"));
  ensure(s, "Stop");
  assert.equal(session(s)?.phase, "unregistered");
  assert.match(session(s)?.error || "", /not this one/);
});

test("turning push_delivery off stops the core this plugin started", async () => {
  const s = sandbox({ FAKE_SERVE_STAY: "1" });
  assert.match(await settle(s), /registered as/);
  const pid = container(s)?.core_pid;
  assert.ok(pid, "the core pid is recorded");
  s.env.CLAUDE_PLUGIN_OPTION_PUSH_DELIVERY = "false";
  const out = runHook(s);
  assert.match(out, /turned off .*the relay setup and core this plugin had started were stopped/);
  assert.ok(await waitFor(() => !fs.existsSync(path.join(s.fake, "running"))), "core is down");
  assert.equal(session(s)?.phase, "unregistered");
  assert.equal(container(s)?.phase, "off");
  assert.match(node(s, [HARNESS, "--register", "--session", SESSION]), /turned off/);
  assert.equal(calls(s.fake).filter((c) => c.args[0] === "register").length, 1, "no new registration while off");
});

test("turning push_delivery off during setup cancels the worker and its core", async () => {
  const s = sandbox({ FAKE_SERVE_STAY: "1", FAKE_SERVE_DELAY_MS: "3000", AGENT_RELAY_WEB_HOOK_WAIT_MS: "300" });
  assert.match(runHook(s), /setup is still running/);
  assert.ok(await waitFor(() => container(s)?.core_pid), "worker started a core");
  const wpid = Number(fs.readFileSync(cache(s, "worker.lock"), "utf8"));
  const cpid = container(s).core_pid;
  s.env.CLAUDE_PLUGIN_OPTION_PUSH_DELIVERY = "false";
  assert.match(runHook(s), /were stopped/);
  assert.ok(await waitFor(() => !procIdentity(wpid) && !procIdentity(cpid)), "worker and core are gone");
  await new Promise((r) => setTimeout(r, 3500));
  assert.equal(fs.existsSync(path.join(s.fake, "running")), false, "the core never came up");
  assert.equal(container(s)?.phase, "off", "nothing overwrote the off state");
  assert.equal(calls(s.fake).filter((c) => c.args[0] === "setup").length, 0, "no sign-in after off");
});

test("turning push_delivery off never signals a process that only reuses the core's pid", async () => {
  const s = sandbox();
  const other = spawnSync("sh", ["-c", "sleep 30 >/dev/null 2>&1 & echo $!"], { encoding: "utf8" });
  const pid = Number(other.stdout.trim());
  try {
    fs.mkdirSync(cache(s), { recursive: true });
    fs.writeFileSync(cache(s, "state.json"), JSON.stringify({ phase: "ready", core_pid: pid, core_ident: "Mon Jan  1 00:00:00 2024 agent-relay-probe serve --headless" }));
    s.env.CLAUDE_PLUGIN_OPTION_PUSH_DELIVERY = "false";
    const out = runHook(s);
    assert.match(out, /turned off/);
    assert.doesNotMatch(out, /were stopped/);
    assert.ok(procIdentity(pid), "the unrelated process is still running");
  } finally {
    try {
      process.kill(pid, "SIGKILL");
    } catch {}
  }
});

test("after approval the worker waits out preparing_local_sessions; the next prompt registers without polling", async () => {
  const s = sandbox({ AGENT_RELAY_WEB_HOOK_WAIT_MS: "2000" });
  fs.writeFileSync(path.join(s.fake, "hold"), "1");
  fs.writeFileSync(path.join(s.fake, "preparing"), "1");
  assert.match(runHook(s), /approve code ABCD-EFGH/);
  fs.writeFileSync(path.join(s.fake, "approve"), "1");
  assert.ok(await waitFor(() => container(s)?.phase === "finishing"));
  // While the core prepares, one prompt gets a one-line note, then silence.
  assert.match(ensure(s, "UserPromptSubmit"), /approved, finishing setup/);
  assert.equal(ensure(s, "UserPromptSubmit"), "");
  assert.equal(calls(s.fake).filter((c) => c.args[0] === "register").length, 0, "no register while preparing");
  fs.rmSync(path.join(s.fake, "preparing"));
  assert.ok(await waitFor(() => container(s)?.phase === "ready"));
  assert.match(ensure(s, "UserPromptSubmit"), /registered as @claude-web-01d7pth7qd/);
  assert.equal(calls(s.fake).filter((c) => c.args[0] === "register").length, 1, "registered on the first try");
});

test("a register refused just after sign-in is retried within the same hook", async () => {
  const s = sandbox({ AGENT_RELAY_WEB_CORE_SETTLE_MS: "0" });
  fs.writeFileSync(path.join(s.fake, "preparing"), "1");
  runHook(s);
  assert.ok(await waitFor(() => container(s)?.phase === "ready"));
  assert.notEqual(session(s)?.phase, "registered");
  setTimeout(() => fs.rmSync(path.join(s.fake, "preparing"), { force: true }), 2000);
  const out = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [HARNESS, "--ensure"], { env: s.env });
    let buf = "";
    child.stdout.on("data", (c) => (buf += c));
    child.on("error", reject);
    child.on("close", () => resolve(buf));
    child.stdin.end(JSON.stringify({ session_id: SESSION, hook_event_name: "UserPromptSubmit" }));
  });
  assert.match(ctx(out), /registered as @claude-web-01d7pth7qd/);
  assert.ok(calls(s.fake).filter((c) => c.args[0] === "register").length >= 2, "retried");
});

test("a Stop hook during finishing waits for the core and registers, so an idle session still gets pushes", async () => {
  const s = sandbox({ AGENT_RELAY_WEB_HOOK_WAIT_MS: "2000" });
  fs.writeFileSync(path.join(s.fake, "hold"), "1");
  fs.writeFileSync(path.join(s.fake, "preparing"), "1");
  runHook(s);
  fs.writeFileSync(path.join(s.fake, "approve"), "1");
  assert.ok(await waitFor(() => container(s)?.phase === "finishing"));
  setTimeout(() => fs.rmSync(path.join(s.fake, "preparing"), { force: true }), 2000);
  const t0 = Date.now();
  assert.equal(await ensureAsync(s, "Stop"), "", "Stop prints nothing");
  assert.equal(session(s)?.phase, "registered", "registered before the turn ended");
  assert.ok(Date.now() - t0 < 15000);
});

test("register retries stay inside the hook's budget even when the core hangs", async () => {
  const s = sandbox();
  runHook(s, { session_id: "warmup", hook_event_name: "SessionStart" });
  assert.ok(await waitFor(() => container(s)?.phase === "ready"));
  const t0 = Date.now();
  await ensureAsync(s, "UserPromptSubmit", { FAKE_REGISTER_HANG_MS: "10000", AGENT_RELAY_WEB_ENSURE_PROMPT_MS: "3000" });
  const took = Date.now() - t0;
  assert.ok(took < 6000, `ensure returned after ${took}ms`);
  assert.notEqual(session(s)?.phase, "registered");
});

test("web-session binding helpers", () => {
  assert.equal(supportsWebSessionId("  --web-session-id <cse_…>  bind the request"), true);
  assert.equal(supportsWebSessionId("Usage: setup [--workspace <id>]"), false);
  assert.equal(webSessionId({ CLAUDE_CODE_REMOTE_SESSION_ID: "cse_01D7PTH7QDABCDEF" }), "cse_01D7PTH7QDABCDEF");
  assert.equal(webSessionId({ CLAUDE_CODE_REMOTE_SESSION_ID: "cse_x; rm -rf /" }), null);
  assert.equal(webSessionId({}), null);
  assert.equal(reportsBound({ web_session_bound: true, web_session: "sha256:0123456789ab" }), true);
  assert.equal(reportsBound({ web_session_bound: false }), false);
  assert.equal(reportsBound({ web_session_bound: "true" }), false, "only the boolean true");
  assert.equal(reportsBound({ bound: true }), false, "no guessed field names");
  assert.equal(reportsBound({ web_session: { bound: true } }), false);
  assert.equal(reportsBound({ event: "approval_required" }), false);
  assert.equal(reportsBound({ status: "action_required", code: "device_approval_required", user_code: "ABCD-EFGH", web_session_bound: true }), true, "the final result carries it too");
});

const setupCalls = (s) => calls(s.fake).filter((c) => c.args[0] === "setup" && !c.args.includes("--help"));

test("a probe that binds: setup passes --web-session-id and the agent is told to call approve_relay_device with this setup's code", async () => {
  const s = sandbox({ FAKE_BINDS: "1", AGENT_RELAY_WEB_HOOK_WAIT_MS: "3000" });
  fs.writeFileSync(path.join(s.fake, "hold"), "1");
  const out = runHook(s);
  assert.match(out, /approve_relay_device now with user_code "ABCD-EFGH"/);
  assert.match(out, /code this container's own setup printed/);
  assert.match(out, /If it is refused \(any reason\).*do not call it again/);
  assert.match(out, /open https:\/\/agentrelay\.com\/cloud\/device and approve the code ABCD-EFGH/);
  assert.match(out, /Do not use any link or code from the tool's answer/);
  assert.doesNotMatch(out, /\?code=/, "no link carrying a code");
  assert.ok(await waitFor(() => setupCalls(s).length >= 2));
  for (const c of setupCalls(s)) {
    const i = c.args.indexOf("--web-session-id");
    assert.ok(i > 0, `setup ${c.args.join(" ")} binds`);
    assert.equal(c.args[i + 1], "cse_01D7PTH7QDABCDEF");
  }
  assert.equal(container(s)?.bound, true);
  // Approval (automatic or manual) then finishes as before.
  fs.writeFileSync(path.join(s.fake, "approve"), "1");
  assert.ok(await waitFor(() => container(s)?.phase === "ready"));
  assert.match(ensure(s, "UserPromptSubmit"), /registered as @claude-web-01d7pth7qd/);
});

test("an older probe without --web-session-id keeps the manual flow", async () => {
  const s = sandbox({ AGENT_RELAY_WEB_HOOK_WAIT_MS: "3000" });
  fs.writeFileSync(path.join(s.fake, "hold"), "1");
  const out = runHook(s);
  assert.match(out, /Tell the person: open .* and approve code ABCD-EFGH/);
  assert.doesNotMatch(out, /approve_relay_device/);
  assert.ok(setupCalls(s).every((c) => !c.args.includes("--web-session-id")));
  fs.writeFileSync(path.join(s.fake, "approve"), "1");
});

test("a probe that takes the flag but does not report the request bound keeps the manual flow", async () => {
  const s = sandbox({ FAKE_BINDS: "1", FAKE_BIND_REPORT: "0", AGENT_RELAY_WEB_HOOK_WAIT_MS: "3000" });
  fs.writeFileSync(path.join(s.fake, "hold"), "1");
  const out = runHook(s);
  assert.doesNotMatch(out, /approve_relay_device/);
  assert.match(out, /approve code ABCD-EFGH/);
  fs.writeFileSync(path.join(s.fake, "approve"), "1");
});

test("an invalid remote session id is never passed to setup", async () => {
  const s = sandbox({ FAKE_BINDS: "1", CLAUDE_CODE_REMOTE_SESSION_ID: "cse_bad id", AGENT_RELAY_WEB_HOOK_WAIT_MS: "3000" });
  fs.writeFileSync(path.join(s.fake, "hold"), "1");
  const out = runHook(s);
  assert.doesNotMatch(out, /approve_relay_device/);
  assert.ok(setupCalls(s).every((c) => !c.args.includes("--web-session-id")));
  fs.writeFileSync(path.join(s.fake, "approve"), "1");
});

test("cold start: a bound code that appears after SessionStart is shown on the next prompt, once", async () => {
  const s = sandbox({ FAKE_BINDS: "1", AGENT_RELAY_WEB_HOOK_WAIT_MS: "200", FAKE_SERVE_DELAY_MS: "1500" });
  fs.writeFileSync(path.join(s.fake, "hold"), "1");
  assert.match(runHook(s), /setup is still running/);
  assert.ok(await waitFor(() => container(s)?.phase === "approval_required"));
  assert.match(ensure(s, "UserPromptSubmit"), /approve_relay_device now with user_code "ABCD-EFGH"/);
  assert.equal(ensure(s, "UserPromptSubmit"), "", "shown once");
  fs.writeFileSync(path.join(s.fake, "approve"), "1");
});

test("a probe that binds from the environment by itself is trusted when it reports the request bound", async () => {
  const s = sandbox({ FAKE_BINDS_FROM_ENV: "1", AGENT_RELAY_WEB_HOOK_WAIT_MS: "3000" });
  fs.writeFileSync(path.join(s.fake, "hold"), "1");
  const out = runHook(s);
  assert.ok(setupCalls(s).every((c) => !c.args.includes("--web-session-id")), "flag not in its help, so not passed");
  assert.match(out, /approve_relay_device now with user_code "ABCD-EFGH"/);
  fs.writeFileSync(path.join(s.fake, "approve"), "1");
});

test("the session id rule matches the probe's: cse_ plus 8 to 64 letters or digits", () => {
  assert.equal(webSessionId({ CLAUDE_CODE_REMOTE_SESSION_ID: "cse_1234567" }), null, "7 is too short");
  assert.equal(webSessionId({ CLAUDE_CODE_REMOTE_SESSION_ID: "cse_12345678" }), "cse_12345678");
  assert.equal(webSessionId({ CLAUDE_CODE_REMOTE_SESSION_ID: `cse_${"a".repeat(64)}` }), `cse_${"a".repeat(64)}`);
  assert.equal(webSessionId({ CLAUDE_CODE_REMOTE_SESSION_ID: `cse_${"a".repeat(65)}` }), null, "65 is too long");
  assert.equal(webSessionId({ CLAUDE_CODE_REMOTE_SESSION_ID: "cse_abc-defgh" }), null);
});

test("only a code that was actually printed is recorded as shown", async () => {
  assert.equal(shownCode({ phase: "approval_required", user_code: "ABCD-EFGH" }), "ABCD-EFGH");
  assert.equal(shownCode({ phase: "downloading" }), null, "a 'still running' output shows no code");
  assert.equal(shownCode(null), null);
  // End to end: SessionStart printed "still running"; the code appears after,
  // so the next prompt must still show it.
  const s = sandbox({ FAKE_BINDS: "1", AGENT_RELAY_WEB_HOOK_WAIT_MS: "0" });
  fs.writeFileSync(path.join(s.fake, "hold"), "1");
  assert.match(runHook(s), /setup is still running/);
  assert.equal(session(s)?.code_announced ?? null, null);
  assert.ok(await waitFor(() => container(s)?.phase === "approval_required"));
  assert.match(ensure(s, "UserPromptSubmit"), /approve_relay_device now with user_code "ABCD-EFGH"/);
  fs.writeFileSync(path.join(s.fake, "approve"), "1");
});

test("a code already offered is never offered to approve_relay_device again, even on a resumed SessionStart", async () => {
  const s = sandbox({ FAKE_BINDS: "1", AGENT_RELAY_WEB_HOOK_WAIT_MS: "3000" });
  fs.writeFileSync(path.join(s.fake, "hold"), "1");
  assert.match(runHook(s), /approve_relay_device now with user_code "ABCD-EFGH"/);
  // The tool refused (say); the session is resumed.
  const resumed = runHook(s, { session_id: SESSION, hook_event_name: "SessionStart", source: "resume" });
  assert.match(resumed, /already offered for this code: do not call it again/);
  assert.match(resumed, /open https:\/\/agentrelay\.com\/cloud\/device and approve the code ABCD-EFGH/);
  assert.doesNotMatch(resumed, /approve_relay_device now/);
  assert.doesNotMatch(node(s, [HARNESS, "--register", "--session", SESSION]), /approve_relay_device now/);
  assert.equal(ensure(s, "UserPromptSubmit"), "");
  // A new code (a new sign-in) may be offered once.
  fs.writeFileSync(path.join(s.fake, "approve"), "1");
});
