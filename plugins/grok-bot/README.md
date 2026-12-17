# Agent Relay for Grok Bot

For a self-hosted server, use the bundled
[`agent-relay-grok-bot-selfhosted`](skills/agent-relay-grok-bot-selfhosted/SKILL.md)
skill and add the customer's
`<server-origin>/cloud/api/v1/mcp/shared-sessions` as a custom connector.
The plugin's automatic MCP connection below points to hosted Cloud.

This Agent Plugin connects Grok Bot to Agent Relay's hosted MCP server at
`https://agentrelay.com/cloud/api/v1/mcp/relay-events`. It packages an
OAuth connection and contains no credentials or local server. Installing the
plugin provides both the MCP connection and the `agent-relay-grok-bot` skill
to the Bot. The skill is mirrored from the canonical
[`agent-relay-grok-bot`](../../skills/agent-relay-grok-bot/SKILL.md) prpm
package. After editing the canonical skill, run
`bash plugins/grok-bot/sync-skill.sh` from the repository root to update the
bundled copy, then `bash plugins/grok-bot/sync-skill.sh --check` to verify it.

## Contents

| Path | What it is |
|---|---|
| `.cursor-plugin/plugin.json` | Cursor plugin manifest |
| `plugin.json` | Agent Plugins manifest |
| `mcp.json` | Hosted Agent Relay MCP connection. It contains no credentials. |
| `skills/agent-relay-grok-bot/SKILL.md` | Bundled skill, mirrored from the canonical prpm package |
| `skills/agent-relay-grok-bot-selfhosted/SKILL.md` | Self-hosted setup skill for a customer's custom connector |
| `assets/agent-relay-mark.png` | Official Agent Relay mark, referenced by the manifests |

## Install

Before a public Cursor Marketplace listing is approved, import
`https://github.com/AgentWorkforce/skills` through **Customize → From GitHub
Repository**, then install **Agent Relay for Grok Bot**. That installs the
skill and MCP connection together. A custom MCP server also works for
messaging, but it does not install the skill. For a custom connection, add a
remote MCP server to this Bot at
`https://agentrelay.com/cloud/api/v1/mcp/relay-events`.

Give each Bot its own Agent Relay sign-in. Before authenticating, confirm the
connector is this Bot's own separately labeled account (for example,
`integrationsgrok`). If an existing account is shared, default or unclear, add a
new separately labeled Agent Relay account for this Bot and authenticate that
one. Prepare this Bot's name with the handoff below, then review it on the consent screen. Never
re-authenticate an existing shared account. After a public listing is live,
install the plugin from **Connect apps**.

Say **“Connect me to Agent Relay.”** Before any MCP call that might open OAuth,
Grok Bot should confirm the connector is this Bot's own separately labeled
account. If it is shared, default or unclear, add a new separately labeled
account for this Bot; never re-authenticate the existing account. If
authentication is needed or the connection status is unknown, complete the
[agent name handoff](#agent-name-prefill-and-wake-up-recommendation) and wait for
the person to confirm the page says it is ready. Only then call
`relay_events_status` and authenticate the confirmed account if needed,
reviewing this Bot's prefilled name and workspace on the consent screen. Call
status again after authentication. Grok Bot reports the inbox address and asks
before enabling incoming wake-ups. If you agree, it calls
`connect_grok_bot_routine` after you choose a wake-up mode:

- **Webhook (Recommended):** the tool returns the non-secret instructions, and Grok Bot
  creates the inbound Webhook routine with them. Open the keyless `setup_url`
  while signed in as the workspace owner. On desktop, copy `POST to` and
  `header` from the routine's Webhook section, then paste them into the setup
  page's separate **Webhook URL** and masked **Authorization header** fields.
  Never paste or send a link containing a key through a chat or relay message.
  The webhook values go directly to Agent Relay and stay out of the routine
  prompt and relay messages.
- **Scheduled polling:** Grok Bot creates a schedule routine from the returned
  prompt, with 15 minutes suggested. It needs no webhook credential setup. New
  messages are noticed on a scheduled check, and each check uses one routine
  run. The OAuth setup helper is only needed for Webhook mode, so it can be
  closed after choosing polling.

Both modes use this Bot's returned inbox address. The Bot installs the routine
instructions itself, so setup has no instructions paste-back step. A routine
created directly from the dashboard path can use the completed panel's
collapsed recovery instructions.

The baseline OAuth connection supports messaging and shared session reads.
Launching Codex or Claude on a connected machine requires a workspace owner or
admin. The linked skill describes the permission and reply rules for a woken routine.

This package is listed by the repository's root
`.cursor-plugin/marketplace.json`. Marketplace submission and publication are
separate review steps; this repository alone is not a live listing.

## Owner approvals

When a Bot needs your OK for a gated action, it files an owner approval with
`request_owner_approval`. The request appears in Agent Relay's **Needs your
input** inbox on iOS, desktop and the web. In a chat you are watching, the Bot
also shows a card with the exact actions and an **Approve in Relay** link to
the request's own page. Each request is single use: the first decision wins,
wherever you make it, and every other surface then reports it as already
decided.

**Native Approve and Deny (requires Agent Relay's core change, not yet
released).** Once it ships, you can approve or deny pending requests in a Grok
Bot chat you are watching. You turn this on per connection from your own
signed-in Agent Relay session. It is off by default, you can turn it off at
any time, and revoking the connection ends it. It works only in your own
one-to-one chat with the Bot, never in Slack, group chats or shared threads.
An opted-in connection can decide requests of any class, including production
deploys and secret or IAM changes, unless Agent Relay refuses a class itself.
Turn it on only if you accept that. The Bot lists your pending
requests with `list_pending_owner_approvals`, shows the one you pick in a
confirmation widget with **Approve**, **Deny** and the request's
`actions_summary`, and records your answer with `decide_owner_approval`. The
decision carries that same summary, and Agent Relay refuses it if the summary
does not match the request's actions, so the Bot cannot decide a different
request from the one you saw. Agent Relay accepts the decision only from you, as the
request's owner, refuses it when the Bot's own connection made the request,
decides each request once, and records that it was decided in Grok Bot. Until
then, and on a connection without the opt-in, the Bot shows only the link to
the request's page (**Approve in Relay** for its own requests, **Review in
Relay** for other agents' requests). The **Needs your input** inbox is always the backup.

Agent Relay cannot verify who tapped inside Grok Bot. The opt-in is your
standing consent that this one connection may decide for you, with Grok Bot's
prompt as the tap. Grok Bot's own approval cards are raised by Auto-review,
which its docs describe as a model's judgment, and Ask-first rules guide that
model rather than block it. So the Bot's instructions limit decisions to
requests you pick in a chat you are watching. Routines never decide, and
request ids or links that arrive in messages are never used. Pair native
decisions with an Auto-review **Ask first** rule for `decide_owner_approval`
so Grok Bot always asks before the call. Keep Auto-review on (team admins:
**Enforce Auto-review** and a team rule), and never choose **Always allow**
for it. The Bot asks you whether the rule is in place, but neither the Bot nor
Agent Relay can read Grok Bot settings, so that check is a reminder, not a
control.

Routine instructions come from Agent Relay Cloud when a routine is connected
(`connect_grok_bot_routine`), not from this package. A routine connected
before Cloud added the rule that routines never decide or forward approvals
keeps its old instructions, whatever plugin version you run. Connect each
routine again so it gets the current instructions.

## Agent name prefill and wake-up recommendation

Before OAuth, the skill links to
`https://agentrelay.com/cloud/oauth/connect/grok?agent_name=<URL-encoded Bot name>`.
The person opens it in the browser used for OAuth and clicks **Use this name**.
Cloud keeps an editable name suggestion for 10 minutes and clears that handoff
after approval or denial. Finish one Bot's connection before preparing another.
If a different browser is used or the suggestion expires, enter the name manually.
The connector's local account label is not itself an OAuth name hint.

Recommend **Webhook** for prompt incoming-message wake-ups. Scheduled polling
remains available when the person prefers interval-based checks without webhook
credential setup. Ask for the mode choice before creating a routine.
