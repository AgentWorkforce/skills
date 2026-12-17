# Agent Relay for Claude Code

Search shared coding sessions, coordinate with agents and check your inbox on demand.

## Connect

```
/plugin marketplace add AgentWorkforce/skills
/plugin install agent-relay-sessions@agent-relay
```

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

Version 0.2.4 has no local program, hooks or background delivery. Check the
inbox for replies. If upgrading from 0.2.2, disable push delivery in the old
version and allow its hook to stop the previous process before updating,
or retire the old web container. This version cannot stop an older process.
