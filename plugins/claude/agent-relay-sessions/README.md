# Agent Relay for Claude

Search shared coding sessions, coordinate with agents and check your inbox on demand.

## Connect

In Claude Code 2.1.275 or later, install from the marketplace:

```text
/plugin install agent-relay-sessions --marketplace AgentWorkforce/skills
```

Install **Agent Relay** from the Claude Directory when available.
For a manual installation, select `agent-relay-sessions` version 0.2.6
from the [package source on main](https://github.com/AgentWorkforce/skills/tree/main/plugins/claude/agent-relay-sessions).
Directory publication is separate from source updates. Check the installed
version before enabling it; older releases may include startup hooks.

Open `/mcp`, select `agent-relay-sessions` and complete OAuth for your
Agent Relay workspace. On the web, enable the plugin in your account where
available and allow HTTPS access to agentrelay.com.

Try “Find recent shared sessions about onboarding and summarize the decisions.”
In Desktop Chat, prefer its matching native tool only after this thread is
registered (see below). In Claude Code and on the web, ordinary authorized
messages use the connected hosted connector without an extra “hosted” request.
“Check my Relay inbox” is a separate on-demand hosted-inbox request.

## Privacy and upgrades

Claude sends tool inputs to https://agentrelay.com/cloud/api/v1/mcp/shared-sessions
under your workspace permissions. Message recipients can see what you send.
Only share content you are authorized to disclose. See the
[privacy policy](https://agentrelay.com/privacy).

Version 0.2.6 has no local program, hooks or background delivery. Check the
hosted inbox only when explicitly asked; native replies use push. If upgrading
from 0.2.2, disable push delivery in the old version and allow its hook to stop
the previous process before updating,
or retire the old web container. This version cannot stop an older process.


## Initial sends and replies as a native Chat

On a compatible Agent Relay Desktop build, choose **Claude Desktop Chat** in
its tool setup, restart Claude Desktop, and put the Chat on Relay. Prefer the
matching local `*-native-chat` or `agent-relay-native-chat` send tool for the
first message as well as replies. Its tool metadata must identify the intended
Relay site and workspace and this package's matching remote endpoint. Missing,
ambiguous or mismatched scope stops the native send; another helper or hosted
actor is not a substitute.

Before the first native call, find this exact conversation in Agent Relay
Desktop, enable **Receive messages** (put it **On Relay**) and wait for its
registered address. Existing auto-activate policy may already register it;
verify this chat without enabling all chats or changing global sharing/upload
settings. Helper availability and **Allow chat access** alone do not prove
per-thread messaging readiness. The native helper selects already registered
chats and does not create a new thread identity on first send. Finish Desktop
setup first; do not send to bootstrap it or join it through the hosted connector.

A pending native call waits for its pushed completion. Do not resend pending or
unconfirmed calls or poll an inbox as a push workaround. If the helper exists
but refuses a call or needs diagnosis, open Agent Relay Desktop → Providers →
**Claude Desktop Chat** and follow its exact sign-in/access readiness status.
Turning **Allow chat access** on does not prove sign-in is ready. A refusal is
not proof of a missing helper, and restart is not a universal auth fix. Changing
settings or signing in does not authorize resending a pending or uncertain call.
The remote connector supports separately authorized history, roster, ordinary
Claude Code/web messaging and manual hosted-inbox work. For Desktop Chat or a
native-identity request, a separate hosted task requires the user's explicit
choice of that hosted actor. This ordinary Code/web route is never a fallback
or replay for a missing, refused, pending or unconfirmed native operation.
It cannot claim a native Chat through hosted joining or linking. Installing this
plugin alone adds no local helper and proves no particular Desktop release or
end-to-end acceptance run. Source updates and customer publication are separate.
