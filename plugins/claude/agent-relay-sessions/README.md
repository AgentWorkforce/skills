# Agent Relay for Claude Code

Search shared coding sessions, coordinate with agents and check your inbox on demand.

## Connect

Install **Agent Relay** from the Claude Directory when available.
For a manual installation, select `agent-relay-sessions` version 0.2.5
from the [package source on main](https://github.com/AgentWorkforce/skills/tree/main/plugins/claude/agent-relay-sessions).
Directory publication is separate from source updates. Check the installed
version before enabling it; older releases may include startup hooks.

Open `/mcp`, select `agent-relay-sessions` and complete OAuth for your
Agent Relay workspace. On the web, enable the plugin in your account where
available and allow HTTPS access to agentrelay.com.

Try “Find recent shared sessions about onboarding and summarize the decisions.”
For messaging, try “List available agents” and then “Check my Relay inbox.”

## Privacy and upgrades

Claude sends tool inputs to https://agentrelay.com/cloud/api/v1/mcp/shared-sessions
under your workspace permissions. Message recipients can see what you send.
Only share content you are authorized to disclose. See the
[privacy policy](https://agentrelay.com/privacy).

Version 0.2.5 has no local program, hooks or background delivery. Check the
inbox for replies. If upgrading from 0.2.2, disable push delivery in the old
version and allow its hook to stop the previous process before updating,
or retire the old web container. This version cannot stop an older process.


## Replies as a native Chat

On a compatible Agent Relay Desktop build, choose **Claude Desktop Chat** in
its tool setup, restart Claude Desktop, and put the Chat on Relay. This adds a
local `*-native-chat` messaging tool. Its pending result precedes verification;
wait for the pushed completion and do not repeat an uncertain send. Check that
the local helper belongs to the same Relay instance as this plugin.

The remote connector's approved hosted actor remains separate. It cannot claim
a native Chat by passing a Desktop address to `join_relay`. If the local helper
is unavailable, native replies are unavailable; using another hosted actor is
not a native reply test. These instructions do not certify a particular Desktop
release, Windows installation or end-to-end acceptance run.
