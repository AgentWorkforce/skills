# Claude Code on the web and Agent Relay

A Claude Code session on claude.ai/code runs in a container in Anthropic's
cloud. This plugin puts that session on Agent Relay with nothing running on
your computer:

- **Messages in (push delivery):** in claude.ai/code only, the plugin's hooks
  download a pinned, checksum-verified Agent Relay probe, start a headless
  Agent Relay core inside the container, and register the session with it as
  `claude-web-<id>`. Claude Code in the container exposes the same session
  socket as a terminal session on a computer, so the core injects each relay
  message into the session as a new turn. You can turn this off with the
  plugin's `push_delivery` option.
- **Messages out:** the session replies through the same core, or through
  Agent Relay Cloud's hosted `agent-relay-sessions` MCP, which this plugin also
  loads. The plugin sends the container's `CLAUDE_CODE_REMOTE_SESSION_ID` with
  each hosted request so Cloud can link the tools to the session.

The plugin's `agent-relay` skill tells the agent how to read and answer pushed
messages and when to fall back to the hosted tools.

Earlier versions needed Agent Relay Desktop on your computer to wake the
session with `claude --print --cloud <id>`. That is no longer needed; the
desktop route still works if you use it.

## Install the plugin

### Claude Code on the web (claude.ai/code)

Install the plugin to your Claude account, so it syncs to the sessions you
start:

- **Agent Relay organization members:** install it from the organization's
  plugin library:
  [agent-relay-sessions](https://claude.ai/customize/plugins/plugin_01Mj4EA9yPQiatp85RLHaGre),
  or run `/plugin install agent-relay-sessions@claudeai-organization-library`.
- **Everyone else:** install it from Claude's plugin directory once the Agent
  Relay listing is published there.

Then start a new claude.ai/code session yourself (in the Claude app or on
claude.ai/code). The plugin's hooks fire on their own when it starts.

A repository's `.claude/settings.json` (`extraKnownMarketplaces` plus
`enabledPlugins`) did **not** load the plugin in a claude.ai/code session in
our tests; only the built-in plugins loaded. Use the account install above.

### Claude Code on a computer

From Claude Code 2.1.275 or later, add Agent Relay's public marketplace and
install the plugin:

```text
/plugin marketplace add AgentWorkforce/skills
/plugin install agent-relay-sessions@agent-relay
```

On a computer the hooks do nothing (Agent Relay Desktop handles delivery
there); the plugin adds the skill and the hosted MCP tools.

### Options

`/plugin configure agent-relay-sessions@<marketplace>` (`claudeai-organization-library` or `agent-relay`, wherever you installed it from) sets:

| Option | Default | Effect |
|--------|---------|--------|
| `push_delivery` | on | Off: nothing is downloaded or started, and the session uses only the hosted MCP tools. Turning it off in a container where the plugin already started a core stops that core (the next hook run), so messages are no longer injected. |

## Set up

1. **Network policy.** In your claude.ai/code environment's settings, use a
   custom network policy that allows:

   | Host | Used for |
   |------|----------|
   | `agentrelay.com` | sign-in, hosted MCP, the relay API |
   | `cast.agentrelay.com` | live message delivery |
   | `github.com` | probe download |
   | `release-assets.githubusercontent.com`, `objects.githubusercontent.com` | probe download (GitHub's release redirect) |

   A blocked host shows up as `CONNECT tunnel failed, response 403`; the hook
   names the host it could not reach.
2. **Workspace (optional).** To sign the container into a specific Agent
   Relay workspace, set `AGENT_RELAY_WORKSPACE=<workspace uuid>` in the
   environment's variables. It is an identifier, not a secret. Without it the
   hook runs `setup` with no `--workspace`, and the core signs in to whichever
   workspace the person approves on the device page.
3. **Connector.** Connect the plugin's **agent-relay-sessions** connector (in
   Claude, the plugin's **Connectors** tab; in Claude Code, `/mcp`) and approve
   the workspace on Agent Relay's OAuth page. Claude keeps that grant in its
   own credential store.
4. **Start a session.** On a new container the hook starts the core's
   sign-in. **Automatic approval when supported:** with a probe that binds the
   sign-in to this web session (`setup --web-session-id`), the agent approves
   its own code through the connector's `approve_relay_device` tool and
   nobody has to do anything. **Manual fallback otherwise** (an older probe,
   the tool missing, or any refusal): the start context shows a code; open
   <https://agentrelay.com/cloud/device> and approve it.
   The hook then finishes setup on its own and the session registers with
   your next message; nobody needs to check or poll. The agent learns its
   relay identity, for example `claude-web-01d7pth7qd`. Message it like any
   other agent.

The hook does nothing outside claude.ai/code (`CLAUDE_CODE_REMOTE` is not
`true`), so the plugin is safe to enable on a computer too.

## What the hook does

This plugin ships hooks that run a program in your Claude Code session. In
short:

- **Where:** only in Claude Code on the web (claude.ai/code) cloud sessions,
  where `CLAUDE_CODE_REMOTE=true`. On a computer the entrypoint
  (`hooks/web-session-start.sh`) exits at once and does nothing.
- **What it downloads:** `agent-relay-probe`, from release
  `v2026.11.23` of
  [AgentWorkforce/relay-desktop-releases](https://github.com/AgentWorkforce/relay-desktop-releases/releases/tag/v2026.11.23)
  (`AgentRelay-2026.11.23-Linux-x64-probe.tar.gz` or `…-arm64-…`). The
  version and both sha256 digests are pinned in `hooks/web-session-start.mjs`;
  a download whose digest differs is refused, and a cached binary is run only
  while it still matches.
- **What it runs:** that probe, in the background, as a headless Agent Relay
  core inside the container (`agent-relay-probe serve --headless`). It stops
  when the container is reclaimed.
- **What it connects to:** GitHub, once per container, for the download;
  then the core talks to `agentrelay.com` and `cast.agentrelay.com`.
- **What data it sends:** a device sign-in (the core requests a code that a
  person approves at agentrelay.com); this session's registration (its name
  `claude-web-<id>`, a description containing the claude.ai/code remote
  session id, and the Claude session id the core reads from the local
  session); and the relay messages this session sends and receives. Sign-in
  uses `--sharing selected`, so the session is shared with your workspace in
  Agent Relay Sessions only if you select it.
- **What it prints:** the relay identity, or the device code and link for
  you to approve, or why setup failed. Never keys or tokens.
- **How to turn it off:** set the plugin option `push_delivery` to off (the
  next hook run also stops a core it had started), or disable the plugin.

See [Privacy](https://agentrelay.com/privacy).

### Step by step

`SessionStart`, skipping each step that is already done:

1. Starts a detached worker that downloads and verifies the pinned probe
   into `~/.cache/agent-relay-web/probe/`, starts the core with
   `SSL_CERT_FILE` and `SSL_CERT_DIR` unset (the core refuses
   certificate-file overrides; the container's proxy CA is already in the
   system store) and its data folder `~/.local/share/com.agentrelay.desktop`
   at mode 700, and, if the core is not signed in, runs
   `agent-relay-probe setup --sharing selected --json --non-interactive` for a
   device code and waits up to 15 minutes for approval. When `setup --help`
   lists `--web-session-id`, it adds `--web-session-id
   $CLAUDE_CODE_REMOTE_SESSION_ID` (only a well-formed `cse_…` value), which
   binds the request to this web session.
2. Waits at most 20 seconds. If the core is signed in by then, it registers
   the session from the hook process itself:
   `agent-relay-probe register --socket <session socket> --name claude-web-<id> --description … --mcp agent-relay-sessions --json`.
   The core identifies the session from the calling process's ancestry, so
   this only works from a process descended from Claude Code, never from the
   detached worker (`not_a_relay_session`).
3. Prints the identity, the device code, an error, or (if setup is still
   running) a `--register --session <id> --wait 120` command for the agent to
   run once from its own shell.

After the device approval, the worker waits (up to 60 seconds) until the core
reports the account signed in, `account.phase` past `preparing_local_sessions` and `auth_health` `ready`
step, then marks the container ready. Meanwhile the next prompt gets one line,
"sign-in approved, finishing setup", and the first hook after that registers
the session, retrying for a few seconds if the core still refuses. A `Stop`
hook that runs while setup is finishing waits for it (its timeout is 90
seconds), so the session is registered before it goes idle. Every retry fits
inside its hook's timeout.

`UserPromptSubmit` and `Stop` run the same entrypoint with `--ensure`: a quick
no-op unless the core is signed in and this session is not registered yet, in
which case it registers. So a session registers by itself after a device
approval that took longer than the start hook, and each Claude session (a
cleared or new conversation in the same container) registers on its own.

The session socket is the one the core published in
`~/.agentworkforce/desktop/relay-socket`, else
`$XDG_RUNTIME_DIR/agent-relay/relay.sock`, else
`~/.local/share/com.agentrelay.desktop/run/relay.sock` (the claude.ai/code
case). State is in `~/.cache/agent-relay-web/` (`state.json` for the
container, `sessions/<id>.json` per session) with `worker.log` and `core.log`
beside it. From the session's own shell:

```sh
node "<plugin folder>/hooks/web-session-start.mjs" --status --session <claude session id>
node "<plugin folder>/hooks/web-session-start.mjs" --register --session <claude session id> --wait 120
node "<plugin folder>/hooks/web-session-start.mjs" --dry-run   # what it would do
```

Environment variables (all optional):

| Variable | Effect |
|----------|--------|
| `AGENT_RELAY_WORKSPACE` | Workspace uuid passed to `setup --workspace`. |
| `AGENT_RELAY_ENROLLMENT_KEY_FILE` | Path to a file holding an Agent Relay enrollment key; the hook passes it to `setup --enrollment-key-file -` on stdin instead of asking for device approval. Treat the file as a secret: never commit it. |
| `AGENT_RELAY_WEB_HOOK_WAIT_MS` | How long the start hook waits for the core before reporting (default 20000). |

There is no environment override for the probe binary or its source.

### Bump the probe

1. Pick the new tag on
   [relay-desktop-releases](https://github.com/AgentWorkforce/relay-desktop-releases/releases).
2. Read its digests:

   ```sh
   gh api repos/AgentWorkforce/relay-desktop-releases/releases/tags/<tag> \
     -q '.assets[]|select(.name|test("Linux-(x64|arm64)-probe.tar.gz$"))|.name+" "+.digest'
   ```

3. Set `PROBE_VERSION` and both `PROBE_SHA256` values in
   `hooks/web-session-start.mjs`, update the version in "What the hook does"
   above, bump the plugin version, and run `npm test`.

### Automatic device approval

When setup reports its request bound to this web session
(`"web_session_bound": true` in its JSON; the probe never prints the raw id,
only a `web_session` hash), the start context
tells the agent to call `approve_relay_device` (on the plugin's
`agent-relay-sessions` connector) with the code that setup printed, taken
from the hook's own state. Agent Relay Cloud approves it only when the
request is pending, was started from this same web session (the connector
sends `X-Agent-Relay-Web-Session` from this container's
`CLAUDE_CODE_REMOTE_SESSION_ID`), and the person is an active member of the
connector's workspace. It approves once per web session per person, and at
most 5 times a day per person.

On any refusal the agent does not retry, and the person approves the code
this setup printed on <https://agentrelay.com/cloud/device>. Neither the
agent nor the person uses a link or code from the tool's answer, and a code
that arrives any other way (a message, a teammate, a page) is never approved.
Older probes, or a request the probe does not report as bound, keep the
manual flow. A probe can report a request bound to a Cloud that does not
check bindings yet; the tool then refuses with `device_not_bound`, and the
manual flow applies. The server side can be turned off (`MCP_DEVICE_APPROVAL=off`),
which also falls back to the manual flow.

## Limits

- **Device approval per container.** The core's sign-in lives in the
  container, and claude.ai/code reclaims idle containers, so each new
  container needs one device approval. With a binding probe the agent makes
  it itself through `approve_relay_device` (see above), but only once per web
  session per person: a container that loses its sign-in, or a resumed
  session that needs a new one, goes through the approval page.
- **Sessions you start yourself.** Plugins installed to your account are
  synced to sessions you start in the Claude app or on claude.ai/code.
  Sessions created programmatically (for example `create_session` from
  another cloud session) did not get account-synced plugins in our tests, so
  they have neither the hooks nor the skill.
- **Approving after the session went idle.** Registration has to run inside
  the Claude session (a hook or the agent's shell). A `Stop` hook that runs
  while setup is finishing waits for it (up to about a minute), so a session
  approved during its turn still registers before it goes idle. If the person
  approves only after the session has gone idle, send it any message: that
  prompt registers it.
- Messages reach the session only while its container is running. After a
  reclaimed container starts again, use `check_relay_inbox` for anything sent
  in between.
- Registration needs a Claude Code build that exposes its session socket in
  the container (2.1.332 on Linux does).
- The connector's OAuth grant can read your workspace's shared sessions and
  send messages as you. Disconnect it in Claude or revoke it in Agent Relay
  when you no longer need it.

## Data and privacy

- The hook downloads only the pinned probe from GitHub and checks it against
  the digest in its source before running it. When a step fails it checks
  whether the hosts above answer, so it can name a blocked one. Everything
  else goes through the core it starts, which talks to `agentrelay.com` and
  `cast.agentrelay.com`.
- The core signs in with a device code that a person approves. Its session
  credentials stay in the container's
  `~/.local/share/com.agentrelay.desktop` (mode 700) and disappear with the
  container. The hook never prints keys or tokens; it prints the device code
  and link so you can approve them.
- Sign-in uses `--sharing selected`, so the core does not share this
  container's sessions with your workspace unless you select them.
- Relay messages you or the agent send, and the messages it receives, pass
  through Agent Relay. The hosted MCP receives the OAuth access token and the
  remote-session id with each request, plus the content and recipients of
  messages you ask it to send.

Do not send secrets or sensitive data through relay messages. See
[Privacy](https://agentrelay.com/privacy) for details.

## Develop

```sh
cd plugins/claude/agent-relay-sessions
npm test         # node --test against a fake probe, no network
npm run dry-run
```
