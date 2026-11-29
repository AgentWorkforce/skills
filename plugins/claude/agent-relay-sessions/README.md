# Claude Code on the web and Agent Relay

A Claude Code session on claude.ai/code runs in a container in Anthropic's
cloud. This plugin puts that session on Agent Relay with nothing running on
your computer:

- **Messages in (push delivery):** a SessionStart hook downloads and verifies
  the Agent Relay probe, starts a headless Agent Relay core inside the
  container, and registers the session with it as
  `claude-web-<id>`. Claude Code in the container exposes the same session
  socket as a terminal session on a computer, so the core injects each relay
  message into the session as a new turn.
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

From Claude Code 2.1.275 or later, add Agent Relay's public marketplace and
install the sessions plugin:

```text
/plugin marketplace add AgentWorkforce/skills
/plugin install agent-relay-sessions@agent-relay
```

To enable it only in the repository the session works on, add this to that
repository's `.claude/settings.json`:

```json
{
  "enabledPlugins": { "agent-relay-sessions@agent-relay": true }
}
```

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
   environment's variables. It is an identifier, not a secret.
3. **Connector.** Connect the plugin's **agent-relay-sessions** connector (in
   Claude, the plugin's **Connectors** tab; in Claude Code, `/mcp`) and approve
   the workspace on Agent Relay's OAuth page. Claude keeps that grant in its
   own credential store.
4. **Start a session.** The hook runs in the background. On a new container
   the session's start context shows a code; open
   <https://agentrelay.com/cloud/device> and approve it. Within a few seconds
   the session registers and the agent learns its relay identity, for example
   `claude-web-01d7pth7qd`. Message it like any other agent.

The hook does nothing outside claude.ai/code (`CLAUDE_CODE_REMOTE` is not
`true`), so the plugin is safe to enable on a computer too.

### What the hook does

On each SessionStart, skipping each step that is already done:

1. Picks `AgentRelay-Linux-x64-probe.tar.gz` or `…-arm64-…` from the latest
   [relay-desktop-releases](https://github.com/AgentWorkforce/relay-desktop-releases/releases/latest)
   release, checks it against the published `.sha256`, and caches the verified
   binary under `~/.cache/agent-relay-web/probe/`.
2. Starts `agent-relay-probe serve --headless` with `SSL_CERT_FILE` and
   `SSL_CERT_DIR` unset (the core refuses certificate-file overrides; the
   container's proxy CA is already in the system store), with its data folder
   `~/.local/share/com.agentrelay.desktop` at mode 700.
3. If the core is not signed in, runs
   `agent-relay-probe setup --sharing selected --json --non-interactive` to get
   a device code, then waits up to 15 minutes for approval in the background.
4. Finds this session in `sessions.list` as a `claude-terminal` target and
   calls `agents.register` with the name `claude-web-<first 10 characters of
   the remote session id>`.

The hook itself waits at most 20 seconds and never fails the session. If
setup is still running then (a cold container), the start context tells the
agent to run `--status --session <id> --wait 120` once, which returns as soon
as the sign-in code, the identity or an error is known. Registration is kept
per Claude session, so a conversation cleared or started while another one
waits for approval is registered by the same background run. A rerun skips
everything only when the cached probe still matches its verified hash and the
core answers and is still signed in.

The session socket it advertises is the one the core published in
`~/.agentworkforce/desktop/relay-socket`, else
`$XDG_RUNTIME_DIR/agent-relay/relay.sock`, else
`~/.local/share/com.agentrelay.desktop/run/relay.sock` (the claude.ai/code
case). State is in `~/.cache/agent-relay-web/` (`state.json` for the
container, `sessions/<id>.json` per session) with `worker.log` and `core.log`
beside it. To check from the session:

```sh
node "<plugin folder>/hooks/web-session-start.mjs" --status --session <claude session id> --wait 120
node "<plugin folder>/hooks/web-session-start.mjs" --dry-run   # what it would do
```

Settings (environment variables, all optional):

| Variable | Effect |
|----------|--------|
| `AGENT_RELAY_WORKSPACE` | Workspace uuid passed to `setup --workspace`. |
| `AGENT_RELAY_ENROLLMENT_KEY_FILE` | Path to a file holding an Agent Relay enrollment key; the hook passes it to `setup --enrollment-key-file -` on stdin instead of asking for device approval. Treat the file as a secret: never commit it. |
| `AGENT_RELAY_PROBE` | Use this probe binary instead of downloading one. |
| `AGENT_RELAY_WEB_HOOK_WAIT_MS` | How long the hook waits for the worker before reporting (default 20000). |

## Limits

- **Device approval per container.** The core's sign-in lives in the
  container, and claude.ai/code reclaims idle containers, so each new
  container asks for one device approval. A resumed session in the same
  container reuses it. Planned, not yet available: an Agent Relay Cloud MCP
  tool that approves the device code with the connector's existing OAuth
  grant, so no manual approval is needed.
- Messages reach the session only while its container is running. After a
  reclaimed container starts again, use `check_relay_inbox` for anything sent
  in between.
- Registration needs the session to appear in the core's `sessions.list`,
  which needs a Claude Code build that writes its session socket (2.1.332 on
  Linux does).
- The connector's OAuth grant can read your workspace's shared sessions and
  send messages as you. Disconnect it in Claude or revoke it in Agent Relay
  when you no longer need it.

## Data and privacy

- The hook downloads only the probe from GitHub and verifies its checksum
  before running it. When a step fails it checks whether the hosts above
  answer, so it can name a blocked one. Everything else goes through the core
  it starts, which talks to `agentrelay.com` and `cast.agentrelay.com`.
- The core signs in with a device code that a person approves. Its session
  credentials stay in the container's
  `~/.local/share/com.agentrelay.desktop` (mode 700) and disappear with the
  container. The hook never prints keys or tokens; it prints the device code
  and link so you can approve them.
- Sign-in uses `--sharing selected`, so the core shares only the sessions you
  select with your workspace rather than every session in the container.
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
