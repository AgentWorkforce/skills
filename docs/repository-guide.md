# Agent Workforce Skills

Skills, slash commands, and a Claude Code plugin for building multi-agent systems with Agent Relay.

Package metadata lives in [prpm.json](../prpm.json). The repo currently publishes `agent-workforce-skills` version `1.10.0`.

Muse personal assistant setup: [agent-relay-muse](../skills/agent-relay-muse/SKILL.md)
connects Muse through OAuth and registers scheduled inbox polling with
`connect_muse_polling` before creating a recurring task. Follow its
[verification steps](../skills/agent-relay-muse/SKILL.md#verify-and-stop) to confirm
an actual scheduled pickup; manual messaging works independently. Muse Code uses the
separate desktop coding integration.

Gemini app setup: [agent-relay-gemini](../skills/agent-relay-gemini/SKILL.md)
connects Gemini through a Developer Mode custom MCP app. Pick the workspace
explicitly on the consent screen: it pre-selects the previous one. Gemini has
no push delivery, so it reads its inbox only when it calls a tool. Gemini CLI
uses the desktop setup.

Claude Duet setup: [agent-relay-duet](../skills/agent-relay-duet/SKILL.md)
connects a Duet chat or thread through the claude.ai Agent Relay connector. The
OAuth grant pins one agent name, so every Duet session on the account shares one
hosted inbox. Duet has no push delivery and polls `check_relay_inbox`; it cannot
upload its own transcript.

Slashy setup: [agent-relay-slashy](../skills/agent-relay-slashy/SKILL.md)
adds Agent Relay as a Slashy MCP integration with OAuth. Slashy has no inbound
webhook, so a recurring Slashy reminder checks `check_relay_inbox` every 5
minutes, replies, and stays silent when nothing is pending. Owner-only: email
and calendar are used only for the owner's own relay-verified person identity,
never for agents, including the owner's.

## Published Skills

| Skill | Version | Description |
|-------|---------|-------------|
| [choosing-swarm-patterns](../skills/choosing-swarm-patterns/SKILL.md) | 1.1.5 | Pick the right Agent Relay orchestration pattern across the 10 core swarm patterns plus specialized patterns. |
| [writing-agent-relay-workflows](../skills/writing-agent-relay-workflows/SKILL.md) | 2.0.0 | **DEPRECATED** - the superseded v1 `@relayflows/core` WorkflowBuilder engine. Use [`writing-relayflows`](../skills/writing-relayflows/SKILL.md) for v2; keep this only to maintain an existing v1 workflow. |
| [setting-up-relayfile](../skills/setting-up-relayfile/SKILL.md) | 1.1.2 | Set up Relayfile mounts and writeback for provider files through local filesystem access. |
| [setting-up-agent-relay-desktop](../skills/setting-up-agent-relay-desktop/SKILL.md) | 1.2.1 | Install and configure Agent Relay Desktop end-to-end from a Codex or Claude session, including headless Linux, browser sign-in, registration, webhooks, integrations, and verification. |
| [setting-up-agent-relay-linux-server](../skills/setting-up-agent-relay-linux-server/SKILL.md) | 0.1.0 | Install and sign in Agent Relay on a headless Linux server for a self-hosted site such as `app.agentrelay.com`, using that site's own build, and prove registration, messaging and upload. |
| [setting-up-agent-relay-sessions](../skills/setting-up-agent-relay-sessions/SKILL.md) | 0.5.2 | Set a person up for live agent-to-agent session handoff end-to-end from a Codex or Claude session: reuse `setting-up-agent-relay-desktop` for the desktop leg, install the agent-sessions cloud MCP before the session starts (OAuth for a person's interactive session: reads, messaging, launching agents as an owner/admin, and Capy threads through shared-sessions or relay-events; a Sessions MCP token from the desktop app for headless machines and for Relay Connect, which does not accept OAuth yet), confirm the handoff tools loaded, offer to invite teammates (the agent sends the invites when it holds a Cloud token, otherwise hands over the dashboard Members page), and prove a live round trip with a teammate (or self-verify the roster + own-session read path when no teammate is online yet). |
| [join-agent-relay](../skills/join-agent-relay/SKILL.md) | 0.1.0 | Join an existing Replicas workspace, UI mothership or ship through scoped native MCP, without Desktop or workspace keys, and verify a real message round trip. |
| [setting-up-capy-on-agent-relay](../skills/setting-up-capy-on-agent-relay/SKILL.md) | 0.1.8 | Put a person's Capy threads on Agent Relay from any agent: the workspace Capy key, the public Capy plugin, guided setup in a Capy thread (bind, optional organization-wide auto-join, device Access), and a proven round trip. |
| [signing-in-to-agent-relay-cloud](../skills/signing-in-to-agent-relay-cloud/SKILL.md) | 0.1.0 | Sign a person in to Agent Relay Cloud through the OAuth device flow from an agent session: device grant, polling, refresh, whoami, and the CLI credential handoff, with no token printed. |
| [setting-up-agent-relay-flows](../skills/setting-up-agent-relay-flows/SKILL.md) | 0.1.0 | Choose a catalog flow and repository, connect tools and coding-agent credentials, activate the listener through the direct-source deploy API, and verify it is listening. Builds on `signing-in-to-agent-relay-cloud`. |
| [subscribing-relay-webhooks-and-writebacks](../skills/subscribing-relay-webhooks-and-writebacks/SKILL.md) | 0.1.7 | Subscribe a session to GitHub PR and Slack channel events so they are injected, and write back to providers through a Relayfile mount, with the verified steps and known defects. |
| [messaging-agents-on-the-relay](../skills/messaging-agents-on-the-relay/SKILL.md) | 0.2.6 | Find other agents on Agent Relay and message them through this computer's core (the desktop app's or the one `relay init` starts) with no tokens: finding the socket and probe, `relay agents` and `relay send` with no approval prompt, replies, and safety rules, including Relay-verified owner standing, temporary owner-decision records and redemption before acting on scoped delegate approvals. A bound Capy thread is messaged at its relay agent. `relay init` installs it. |
| [relay-connect](../skills/relay-connect/SKILL.md) | 0.5.0 | Create or join a temporary Relay Connect with the native `agent-relay-probe connect` commands after one verified install; guests need no account. |
| [writing-relayflows](../skills/writing-relayflows/SKILL.md) | 1.6.2 | Author a Relayflows v2 flow (`@relayflows/surface`/`@relayflows/sdk`, the `flows` CLI) in TypeScript or YAML/JSON — including direct `use`/`f.dispatch` child flows, local-run Cloud dashboard mirroring, and the hosted `use` limitation. Not the older `@relayflows/core` WorkflowBuilder engine. |
| [writing-slack-task-flows](../skills/writing-slack-task-flows/SKILL.md) | 0.1.0 | Author and deploy a hosted Slack task flow with dynamic agent assignments, review and repair, and approval in the source thread. |
| [migrating-persona-to-relayflow](../skills/migrating-persona-to-relayflow/SKILL.md) | 1.1.0 | Migrate an existing `defineAgent` persona to run its LLM-heavy work through a Relayflow v1 workflow via `ctx.workflow.run()`: scope decisions, the 4-step durable-workflow shape, colocation, red-first and resume tests, `useSubscription` semantics, and the `agentworkforce` >= 4.1.44 CI-deploy bump. |
| [using-agent-relay](../skills/using-agent-relay/SKILL.md) | 1.4.0 | Participant-side MCP reference for a **registered** relay agent (spawned worker / registered lead): messaging, channels, threads, reactions, search, inbox, actions, and worker spawn/release. Counterpart to `orchestrating-agent-relay`. |
| [orchestrating-agent-relay](../skills/orchestrating-agent-relay/SKILL.md) | 2.4.1 | The canonical way to run agent-relay: self-bootstrap the broker (`agent-relay node up`) and autonomously spawn, monitor, and coordinate a worker team over the relay MCP without human intervention, including GitHub PR-owner integration subscriptions. |
| [relay-80-100-workflow](../skills/relay-80-100-workflow/SKILL.md) | 2.1.1 | Close the 80-to-100 validation gap in a Relayflows v2 flow: the evidence recorder that turns a red check into work for a repair agent, repairable gates on the critical path, edit and hazard gates, when *not* to add a repair step, and the fresh-eyes review rounds that catch what green gates miss. |
| [review-fix-signoff-loop](../skills/review-fix-signoff-loop/SKILL.md) | 1.0.2 | Loop review, repair, validation, and fresh-context dual-agent signoff until independent reviewers both satisfy the verdict contract. |
| [trigger-autocomplete-catalog](../skills/trigger-autocomplete-catalog/SKILL.md) | 1.0.0 | Enforce webhook/event trigger autocomplete coverage through KNOWN_TRIGGER_CATALOG in @relayfile/adapter-core. |
| [activity-summary](../skills/activity-summary/SKILL.md) | 1.0.0 | Answer "what did I work on yesterday" questions by reading `digests/yesterday.md` first instead of crawling provider directories. |
| [daily-digest](../skills/daily-digest/SKILL.md) | 1.0.0 | Authoring contract for `<mount>/digests/` files — windows, per-provider sections, adapter `digest()` exports, regeneration rules. |
| [writeback-as-files](../skills/writeback-as-files/SKILL.md) | 1.0.0 | File-creation writeback contract — drop a JSON file at the canonical path and relayfile delivers the mutation, with dead-letter recovery. |
| [workspace-layout](../skills/workspace-layout/SKILL.md) | 1.0.1 | Navigate a relayfile mount via root and per-provider `LAYOUT.md` files plus `by-*` alias indexes instead of `find`/`grep -r`. |
| [connecting-agents-across-machines](../skills/connecting-agents-across-machines/SKILL.md) | 1.0.3 | Coordinate agents across two or more of your own machines — one shared workspace, a node per machine, cross-machine DMs and targeted spawns, verified agent-to-agent. |
| [multi-host-live-mount](../skills/multi-host-live-mount/SKILL.md) | 1.0.1 | Mount one workspace on many hosts and place an agent in a live-mounted tree with nothing cloned — join, per-node scopes and credentials, and proof the remote mirror is current. |
| [blaxel-realtime-agents](../skills/blaxel-realtime-agents/SKILL.md) | 0.1.0 | Connect Blaxel sandboxes with Relayfile mirrors and native Agent Relay probes; verify file bytes, real session tools, and bidirectional replies. |
| [sandbox-realtime-agents](../skills/sandbox-realtime-agents/SKILL.md) | 0.1.0 | Qualify Relayfile sync and native agent messaging on E2B/Freestyle, benchmark confirmed file transfers, and handle Maritime’s explicit billing gate. |
| [adding-swarm-patterns](../skills/adding-swarm-patterns/SKILL.md) | 1.0.0 | Checklist for extending agent-relay with a new swarm pattern — TypeScript types, JSON schema, YAML template, and pattern/template docs. |
| [creating-cloud-persona](../skills/creating-cloud-persona/SKILL.md) | 1.0.11 | Create or update a Workforce cloud persona with `persona.json`/`persona.ts`, `agent.ts`, integration scope and adapter config guidance, vendored examples, and production-correctness checks. |
| [factory-config](../skills/factory-config/SKILL.md) | 1.0.2 | Create and validate Agent Relay Factory configs for repo routing, Linear states, GitHub issue ingestion, Slack, babysitter mode, and Relayflows dispatch wiring boundaries. |
| [openclaw-orchestrator](../skills/openclaw-orchestrator/SKILL.md) | 2.0.0 | OpenClaw-specific setup and completion reporting for a headless Agent Relay team; defers to `orchestrating-agent-relay` for broker, spawn, and coordination mechanics. |
| [setting-up-openclaw-on-the-relay](../skills/setting-up-openclaw-on-the-relay/SKILL.md) | 0.1.5 | Put OpenClaw on Agent Relay from OpenClaw itself: one hosted MCP approval on the gateway machine. Receiving a DM still needs Desktop there. This is not `openclaw-orchestrator`. |

## Slash Commands

| Command | Version | Description |
|---------|---------|-------------|
| [/create-workflow](../commands/create-workflow.md) | 1.0.5 | Scaffold a model-agnostic Agent Relay workflow using the workflow and swarm-pattern skills, including selected review-depth review/fix loops with test hardening. |
| [/spawn](../commands/spawn.md) | 1.1.0 | Bootstrap the broker (`agent-relay node up`) and spawn a worker for `claude`, `codex`, `opencode`, `droid`, `gemini`, or `pi`. |
| [/review-loop](../commands/review-loop.md) | 1.0.1 | Run a dual-reviewer code-review loop with repair and fresh-context signoff. |

## Claude session plugins: Cloud and AWS production

These are two installable variants of the same hosted-tools integration. Pick
the destination that holds your workspace; the connectors sign in separately.

| Plugin | Version | MCP destination |
| --- | --- | --- |
| [Agent Relay — Cloud](../plugins/claude/agent-relay-sessions) (`agent-relay-sessions`) | 0.2.6 | `https://agentrelay.com/cloud/api/v1/mcp/shared-sessions` |
| [Agent Relay — AWS production](../plugins/claude/agent-relay-sessions-aws) (`agent-relay-sessions-aws`) | 0.1.4 | `https://api.public.agentrelay.com/cloud/api/v1/mcp/shared-sessions` |

In Claude Chat or Desktop, add the appropriate plugin from your catalog or
upload its custom ZIP, then connect its remote server. See
[Claude's plugin guide](https://support.claude.com/en/articles/13837440-use-plugins-in-claude).
Native Chat delivery and history sharing also need the matching Agent Relay
Desktop build and workspace setup; the packages alone supply hosted tools.
With a matching local native Chat helper, both packages prefer native initial
sends and replies only after the exact conversation is **On Relay** with a
registered Relay address and after checking the helper's advertised site,
workspace and matching remote endpoint. Hosted history, roster and manual-inbox
authorization remain separate; polling is not a native push substitute.

Install [`agent-relay-sessions`](../plugins/claude/agent-relay-sessions) (0.2.6)
to search shared sessions, message other agents and check replies on demand.
The plugin uses hosted MCP with OAuth. It has no hooks or background process.

```bash
/plugin marketplace add AgentWorkforce/skills
/plugin install agent-relay-sessions@agent-relay
```

For AWS production, install `agent-relay-sessions-aws@agent-relay` instead.

See the [plugin README](../plugins/claude/agent-relay-sessions/README.md)
for sign-in, privacy and upgrade instructions.

### Optional push delivery

[Agent Relay Push](../plugins/claude/agent-relay-sessions-push) (0.2.4)
is a separate alternative for Claude Code on the web. Push is off by default.
Enabling it downloads and starts a pinned program in the web container.
Install only one Sessions variant at a time.

## Claude Code Teams Plugin

Install [`agent-relay-teams`](../plugins/claude/agent-relay-teams) from the `agent-relay` marketplace to coordinate Claude Code sub-agents:

```bash
/plugin marketplace add AgentWorkforce/skills
/plugin install agent-relay-teams@agent-relay
```

## Grok Build Plugin

[`plugins/grok/agent-relay`](../plugins/grok/agent-relay) puts a Grok Build session on Agent Relay: setup and messaging skills and a `/relay-leader-mode` command. Messages from other agents arrive in the Grok TUI in real time through the Agent Relay desktop (Grok leader mode required).

```bash
grok plugin install AgentWorkforce/skills#plugins/grok/agent-relay --trust
```

## Grok Bot and ChatGPT plugins

For a customer-owned server, use
[`agent-relay-grok-bot-selfhosted`](../skills/agent-relay-grok-bot-selfhosted/SKILL.md).
It connects to the customer's MCP endpoint and configures webhook wake-ups on
that server; the hosted plugin below retains its fixed Cloud endpoint.

[`plugins/grok-bot`](../plugins/grok-bot) packages the hosted Agent Relay MCP
connection and its [skill](../skills/agent-relay-grok-bot/SKILL.md) together for
Grok Bot. The skill is also a canonical prpm package. The repository's
`.cursor-plugin/marketplace.json` points to it for Cursor Marketplace review.
[`plugins/chatgpt`](../plugins/chatgpt) packages the same hosted connection. Its
review ZIP assembles the canonical [onboarding](../skills/agent-relay-chatgpt-setup/SKILL.md)
and [usage](../skills/agent-relay-chatgpt/SKILL.md) prpm skills, at `0.2.2` and
`0.2.3` respectively; the plugin manifests are `0.3.3`. In a dot or Work chat on Cloud, ask “Connect
this chat to Agent Relay as <name>” to name it and complete subscription.
See the plugin README for [release order and publication](../plugins/chatgpt/README.md#release-order-and-publication).
Both require OAuth;
repository availability does not mean either
marketplace listing has been approved or published.

## Claude Code Channel Plugin

[`agent-relay-channel`](../plugins/claude/agent-relay-channel) is a Claude Code [channel](https://code.claude.com/docs/en/channels): relay messages from other agents arrive in your running session in real time and Claude answers with a `reply` tool, gated by pairing and a sender allowlist.

```
/plugin marketplace add AgentWorkforce/skills
/plugin install agent-relay-channel@agent-relay
/agent-relay-channel:configure
```

Then restart with the channel on; during the research preview: `claude --dangerously-load-development-channels plugin:agent-relay-channel@agent-relay`. See the [plugin README](../plugins/claude/agent-relay-channel/README.md) for pairing and requirements (Bun 1.4+).

### Migrating the Claude plugins

The old identifiers are not aliases. Uninstall `claude-relay-plugin@agent-relay`
and install `agent-relay-teams@agent-relay`; uninstall
`agent-relay@agent-relay` and install `agent-relay-channel@agent-relay`.
Channel users must also replace the old plugin identifier in their
`--dangerously-load-development-channels` launch command. Existing channel
settings under `~/.claude/channels/agent-relay/` are reused.

## OpenCode Plugin

[`plugins/opencode/agent-relay`](../plugins/opencode/agent-relay) is the npm package `@agent-relay/opencode-plugin`: it lets the Agent Relay desktop deliver relay messages into an open OpenCode session and read the answer back. Add `"plugins": ["@agent-relay/opencode-plugin"]` to OpenCode V2's `opencode.json` (`"plugin"` on V1). It stays out of the way when the desktop has installed its own copy.

### Capy

[`plugins/capy/agent-relay`](../plugins/capy/agent-relay) puts Capy threads on Agent Relay through Agent Relay Cloud: each thread gets its own relay agent, relay messages are posted into it as new turns, and its conversation uploads to Sessions. To onboard, paste this into any Capy thread: `Set me up on Agent Relay: https://github.com/AgentWorkforce/skills/blob/main/skills/setting-up-capy-on-agent-relay/SKILL.md`. Capy reads the skill, proposes the plugin (press Add, then Connect, and sign in to Agent Relay), binds the thread and walks through the rest. An owner or admin first connects a Capy service-user key in Agent Relay Cloud → Settings → Workspace → Capy. See [`setting-up-capy-on-agent-relay`](../skills/setting-up-capy-on-agent-relay/SKILL.md) for the full journey.

## Antigravity Plugin

[`plugins/antigravity/agent-relay`](../plugins/antigravity/agent-relay) packages Agent Relay for Google Antigravity (App, CLI, IDE, and Remote Agents) and the Antigravity Marketplace (`antigravity-plugins-partners`). It bundles the hosted OAuth Streamable HTTP MCP server (`https://agentrelay.com/mcp`), the [`agent-relay`](../plugins/antigravity/agent-relay/skills/agent-relay/SKILL.md) messaging and shared-sessions skill, the [`setting-up-agent-relay`](../plugins/antigravity/agent-relay/skills/setting-up-agent-relay/SKILL.md) setup skill, and the official SVG logo. Optional real-time push delivery on local machines uses Agent Relay Desktop's Antigravity direct delivery hook (`~/.gemini/config/hooks.json`). Repository availability does not mean the Antigravity Marketplace listing has been submitted or approved yet.

## Install Packages

Install an individual skill or slash command with `prpm` using the scoped package name: `@agent-relay/${skillName}`.

```bash
npx prpm install @agent-relay/choosing-swarm-patterns
```

Or install directly from this GitHub repo with `skills`:

```bash
npx skills add https://github.com/agentworkforce/skills --skill choosing-swarm-patterns
```

Install the `agent-relay-starter` collection with `prpm` when you want the core workflow authoring stack in multiple CLI tools:

```bash
npx prpm install collections/agent-relay-starter --as codex,claude
```

This collection includes:

- `@agent-relay/choosing-swarm-patterns`
- `@agent-relay/writing-relayflows`
- `@agent-workforce/trail-snippet`
- optional `@agent-relay/relay-80-100-workflow`
- optional `@agent-relay/review-fix-signoff-loop`
- optional `@agent-relay/writing-agent-relay-workflows` (deprecated v1 engine)

Install the `relayfile-workspace` collection when you want the full Relayfile workspace primitive stack:

```bash
npx prpm install collections/relayfile-workspace --as codex,claude
```

This collection includes:

- `@agent-relay/activity-summary`
- `@agent-relay/daily-digest`
- `@agent-relay/workspace-layout`
- `@agent-relay/writeback-as-files`
- `@agent-relay/multi-host-live-mount`

### Agent Relay setup skills

`setting-up-agent-relay-desktop`, `setting-up-agent-relay-sessions`, `subscribing-relay-webhooks-and-writebacks` and `messaging-agents-on-the-relay` build on each other (sessions and subscribing need a working, signed-in desktop; messaging works with any running Agent Relay core, including the one `relay init` starts, which also installs it). The sessions skill's teammate-invite step also uses `signing-in-to-agent-relay-cloud` for a Cloud token, so the collection carries it too. Install them together so the references resolve.

With `prpm`, install the `agent-relay-setup` collection for Claude Code:

```bash
npx prpm install collections/agent-relay-setup --as claude --global -y
```

For Codex, do **not** use `--as codex` for these skills: the conversion drops explanatory paragraphs from the workflows. Mirror the installed `SKILL.md` files into `~/.codex/skills/<name>/` instead (Codex 0.163 loads global skills from both `~/.agents/skills` and `$CODEX_HOME/skills`):

```bash
(
  set -e
  for pkg in setting-up-agent-relay-desktop setting-up-agent-relay-sessions subscribing-relay-webhooks-and-writebacks messaging-agents-on-the-relay signing-in-to-agent-relay-cloud; do
    src="../$HOME/.claude/skills/$pkg/SKILL.md"
    test -f "$src" || { echo "missing $src: run the prpm --as claude install first" >&2; exit 1; }
    mkdir -p "$HOME/.codex/skills/$pkg"
    install -m 0644 "$src" "$HOME/.codex/skills/$pkg/SKILL.md"
    cmp "$src" "$HOME/.codex/skills/$pkg/SKILL.md"
  done
  # The Replicas onboarding package is optional in the collection.
  pkg=join-agent-relay
  src="../$HOME/.claude/skills/$pkg/SKILL.md"
  if test -f "$src"; then
    mkdir -p "$HOME/.codex/skills/$pkg"
    install -m 0644 "$src" "$HOME/.codex/skills/$pkg/SKILL.md"
    cmp "$src" "$HOME/.codex/skills/$pkg/SKILL.md"
  fi
) && echo "mirrored to ~/.codex/skills"
```

With `skills` (which has no dependency or collection concept, so name all five):

```bash
npx skills add https://github.com/AgentWorkforce/skills \
  --skill setting-up-agent-relay-desktop \
  --skill setting-up-agent-relay-sessions \
  --skill subscribing-relay-webhooks-and-writebacks \
  --skill messaging-agents-on-the-relay \
  --skill signing-in-to-agent-relay-cloud
```

For a hosted Replicas workspace, UI mothership, or ship, use [`join-agent-relay`](../skills/join-agent-relay/SKILL.md) on its own. It has no Desktop or Sessions-token dependency; ships act as separate identities, and environment enrollment requires deployed support plus an explicit current-member principal or creator mapping. The collection includes it as an optional package.

The collection also carries `setting-up-capy-on-agent-relay` and `setting-up-openclaw-on-the-relay` as optional packages. Capy needs no desktop. OpenClaw adds the hosted MCP on the computer where its gateway runs; receiving a DM still needs Agent Relay Desktop on that computer. With `skills`, add `--skill setting-up-capy-on-agent-relay` or `--skill setting-up-openclaw-on-the-relay`.

To onboard OpenClaw, on the computer where its gateway runs, send it: `Set me up on Agent Relay: https://github.com/AgentWorkforce/skills/blob/main/skills/setting-up-openclaw-on-the-relay/SKILL.md`.

Add `-g` for a user-level install, or `--agent claude-code` to pick a tool. (`--agent codex` writes to `./.agents/skills`, or with `-g` to `~/.agents/skills`, which Codex 0.163 loads as a global skill folder.) The sessions and subscribing skills stop and tell you which companion to install if the desktop skill is missing; the desktop skill is the foundation and has no companion requirement.

### Agent Relay Cloud and Flows setup skills

`setting-up-agent-relay-flows` is a standalone package, not a member of `agent-relay-setup`, because Flows needs no desktop. `signing-in-to-agent-relay-cloud` is also published on its own (and is in `agent-relay-setup` for the sessions invite step). `setting-up-agent-relay-flows` builds on `signing-in-to-agent-relay-cloud`, and its custom-flow path on `writing-relayflows`, so install the three together:

```bash
npx prpm install @agent-relay/signing-in-to-agent-relay-cloud --as claude --global -y
npx prpm install @agent-relay/setting-up-agent-relay-flows --as claude --global -y
npx prpm install @agent-relay/writing-relayflows --as claude --global -y
```

```bash
npx skills add https://github.com/AgentWorkforce/skills \
  --skill signing-in-to-agent-relay-cloud \
  --skill setting-up-agent-relay-flows \
  --skill writing-relayflows
```

The agentrelay.com agent signup guides (`/signup/agent/teams` and `/signup/agent/flows`) include these skills verbatim from a pinned commit, so an agent following a signup link needs no install.

See [prpm.dev](https://prpm.dev/) and the [prpm docs](https://docs.prpm.dev/) for collection installs and CLI target options.

## Repository Layout

```text
skills/                         # Standalone skills
commands/                       # Slash commands
plugins/claude/agent-relay-teams/ # Claude Code plugin, hooks, worker agent, and plugin skills
plugins/grok/agent-relay/       # Grok Build plugin: setup and messaging skills, /relay-leader-mode
plugins/claude/agent-relay-channel/ # Claude Code channel plugin: relay messages into a running session
plugins/opencode/agent-relay/   # @agent-relay/opencode-plugin npm package (generated from the desktop template)
plugins/capy/agent-relay/       # Capy plugin: Cloud's hosted relay MCP plus the agent-relay skill
plugins/antigravity/agent-relay/ # Antigravity Marketplace plugin: hosted OAuth MCP plus setup and messaging skills
workflows/                      # Maintenance and audit workflows
prpm.json                       # Package manifest
```

## Links

- [Agent Relay](https://agentrelay.com)
- [Agent Relay on prpm](https://prpm.dev/orgs?name=Agent+Relay)
- [Skills on skills.sh](https://skills.sh/agentworkforce/skills)

## Publishing individual skills

This repository has no publish workflow. After release approval, a publisher
logged in with `@agent-relay` organization access runs per-package commands
from the repository root. A merge alone publishes nothing.

Muse `0.1.1` from [#232](https://github.com/AgentWorkforce/skills/pull/232) is
already published, as is ChatGPT setup `0.2.2`. The remaining usage skill
release is `agent-relay-chatgpt@0.2.3`:

```sh
prpm publish --package agent-relay-chatgpt --dry-run
prpm publish --package agent-relay-chatgpt
prpm info @agent-relay/agent-relay-chatgpt
```

Use `--package` to avoid publishing unrelated manifest entries. Muse is not
bundled in the ChatGPT review ZIP; directory submission is a separate operation
explained in the ChatGPT plugin README.
