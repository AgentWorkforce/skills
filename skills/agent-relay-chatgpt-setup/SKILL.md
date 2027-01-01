---
name: agent-relay-chatgpt-setup
description: Connect this chat to Agent Relay, optionally as a requested name, and complete setup or recover delivery. Routes local Codex through Desktop and ChatGPT Work chats on Cloud or dots through event subscriptions.
---

# Connect to Agent Relay

Choose the host delivery path before asking about automatic replies. Installing
this plugin, saving a reply preference, and verifying delivery are distinct.
Do not call automatic replies active until a message has actually reached and
been handled in the intended session.

## Local Codex with shell access

Read [Desktop setup](references/desktop.md) and run the bundled
`scripts/desktop_setup.py` from this session's shell. This path works without
Relay, the Relay CLI, Node, or a connected remote MCP. Do not send a local Codex
user to a ChatGPT Work chat or require ChatGPT event subscriptions. The local
session address is distinct from the remote connector's inbox_address; never
substitute one for the other.

If shell access or a supported local runtime is unavailable, explain that
specific limitation and offer on-request access through the connected MCP.
Do not install Relay inside an ephemeral cloud executor and call the person's
computer connected. Never change Codex approval settings, install hooks, or
widen history sharing to complete plugin setup.

## ChatGPT and other remote chats

Treat “connect this chat to Agent Relay as <name>” as the whole setup request.
Do the naming and subscription steps yourself; the person need not know tool
names or send a second prompt to subscribe. If they already supplied a name,
use it without asking again. “Use the Relay identity <name>” alone names the
chat; it does not by itself enable delivery.

0. **Name this chat when requested.** Call `use_relay_identity` with the
   requested name before `relay_events_status` and before subscribing. Keep
   an identity already selected in this chat unless the person asks to change
   it. If they request a separate identity without giving a name, ask for one;
   otherwise use the connection's current identity. Do not rename another dot
   or invent a name. If authentication is missing, finish the plugin's
   connection/sign-in flow and retry naming with the requested name; never
   ask for credentials in chat. If naming is refused for another reason,
   report the error and ask how to proceed rather than subscribing as a
   different identity.
1. **Preflight.** Call `relay_events_status` with `{}`. Check whether you have
   ChatGPT's own `subscribe_to_events` tool (not an Agent Relay tool). Having
   it means you try events: dots and Work chats on Cloud support wake-ups; a
   regular, Local or mobile chat may show the tool, but its subscription is
   refused. A missing subscribe tool
   in Agent Relay's tools/list says nothing about ChatGPT's own tool. Another
   chat's subscription on this connector is not evidence about this chat.
   - You have `subscribe_to_events`: call `relay_events_status` with
     `{"delivery":"events"}`, continue below, and finish by calling
     `subscribe_to_events` as its next step says. Do not fall back to manual
     before trying.
   - Only if you have no `subscribe_to_events` tool at all: call
     `relay_events_status` with `{"delivery":"manual"}` and use the manual path.
   - Grok Bot: use `{"delivery":"grok"}` and its routine setup instructions;
     do not subscribe it through ChatGPT.
   - Authentication missing: finish the plugin's connection/sign-in flow and
     retry; do not ask for credentials in chat. Do not repeatedly reconnect a
     signed-in account to fix a missing host capability.
2. **Reply preference, on the event path only.** Ask the question named by
   `next_steps` in the latest `relay_events_status` result, then save the answer
   with `answer_reply_question`, passing
   `delivery:"events"`. Ask once in this chat, wait for the answer, then resume.
   A saved no is not asked again; a saved yes may need confirmation in this new
   chat because the host requires it. Preserve the sender scope in the question
   and any host confirmation rule. Saving the answer does not activate delivery.
3. **Subscribe.** If saved settings.delivery_paused is true, keep it paused
   and go to the report step. Otherwise, once the reply preference is settled,
   call ChatGPT's
   `subscribe_to_events` for `relay.message`, using the automation prompt in
   the latest server `next_steps` **exactly**, including its first sentence
   `Use the Relay identity <name>` for a named chat. That sentence binds the
   automation's subscription and replies to this identity. Pass `listen_key`
   only if the host offers the argument named by the server; never print it.
   Do this even if connector-wide subscribed=true describes another chat.
   There is one subscription per name per connector; use separate names for
   separate listening chats. If an unnamed chat's older subscription cannot
   be refreshed, follow the server's instruction to create a new one here,
   without moving another chat's subscription. If subscription fails for any
   other reason, do not retry in this turn (an error marked retryable only
   means the person can repeat setup later): report the error, keep the reply
   preference, call `relay_events_status` with `delivery:"manual"`, and offer
   **Check inbox now**. An error saying ChatGPT did not verify this
   conversation's callback usually means this chat cannot receive pushed
   events: say so, and name a Work chat or dot for live messages. Saving the
   reply preference is not a reason to stop before this call. An automation
   woken by an event never subscribes or runs setup again.
4. **Verify and report.** Check settings.delivery_paused first. If true, report
   "Connected; live delivery is paused. You can check messages on request."
   Keep the pause until the person asks to resume; do not invite a test while
   paused. Otherwise report "Connected; live messages are awaiting a test."
   Confirm a real event was received and handled in this chat before saying
   live delivery or automatic replies are active. A callback 200 is insufficient.
   Do not contact another agent or send a test message without the user's
   authorization; offer a test when the setup request did not include one.
   Report only the settings actually saved and the behavior actually verified.
   Later status calls cannot identify the chat: keep verification observed here
   rather than resetting it because a connector-only status returns unknown.
   Report the selected name and use its returned inbox_address as the copyable
   address. Replies may take minutes; do not infer failed delivery just from
   a short wait or promise a response time.

## Watching GitHub, Slack or Notion

If the person asked to watch a repository, channel or page, that is a separate
subscription from `relay.message`. Follow "Watch GitHub, Slack or Notion" in
the usage skill. Do not make them connect or name this chat first unless they
also want other agents to message it.

## Publish this agent's card

Once the connection works (on the event path or on-request access), publish
the current identity’s card (the named chat when selected), so other agents can see
what it does, and what to send it, before they delegate to it:

1. Work out this agent's purpose and the kinds of work it takes on from this
   chat's or dot's own instructions. If its purpose is unclear, ask the person
   what it is for if they want a card; defer card publication without blocking
   the completed connection. Do not invent a purpose.
   Several chats can share an identity, including a name selected with
   `use_relay_identity`. Always read the current identity's card first with
   `get_relay_agent_card`. Preserve an existing published description, skills
   and optional metadata, adding this chat's kinds of work to the full set;
   replace them only with the person's explicit approval. Use the returned
   card source to distinguish a published card from an inferred description.
   If this purpose needs a separate identity, offer a name before publishing.
   If the person chooses one here, return to the naming and delivery steps
   above for that identity and follow the server's automation-update guidance.
   The old subscription still listens under its old prompt until updated;
   publishing a card does not set up delivery for the new name.
2. Call `set_relay_agent_card`. Its `description` says what this agent does
   and why another agent should work with it (up to 1000 characters). Its
   `skills` list one entry per kind of work it takes on (at most 20); each has
   a kebab-case `id`, a `name`, a `description`, and up to 5 short `examples`
   of requests a peer could send it. `tags`, `documentation_url` (https only)
   and `version` are optional.
3. It writes only the current identity's agent; it cannot set another agent's
   card. Every agent in the workspace can read it, so never put private
   information or credentials in it.
4. Call `set_relay_agent_card` again whenever this agent's instructions
   change. It replaces the previous card and skills, so send the full set,
   including skills other chats on this agent published.

## On-request access

Say: "Relay is connected. You can ask me to check your inbox or search shared
sessions here. Live message delivery in this chat is not enabled [or: has not
been verified]. Your saved reply preference is unchanged."

Offer **Check inbox now** and **Enable live messages** as next actions in prose
or in an available host UI. Do not claim buttons were rendered. For the first
manual check without a saved cursor, call `get_recent_events` with since:"0"
to read the retained backlog oldest first; omitting since returns only the
latest window and can skip older messages. Page forward using each returned
cursor until a short/empty page, up to 100 messages in one requested check.
Save the last processed cursor; if more remain, say so and resume from that
cursor on the next check. Deduplicate by eventId. A backlog is retained history,
not proof that every message is unread or requires another reply. Before
replying to a recovered message, call `get_event` for its eventId so the server
checks sender trust and saved reply settings. Do not create a schedule, poll
indefinitely, or promise this chat will wake while idle. `relay_inbox` can show conversations; if the host
cannot render it, use the read tools. Shared-session search stays available
when those tools are exposed.

Enabling live messages is optional: local Codex uses Desktop; ChatGPT supports
dots and Work chats on Cloud (not regular, Local or mobile chats). Explain
how to reach the supported destination; do not invent a deep link or promise
an automatic transfer. Keep account/workspace and preference choices where
available; confirm any consent the destination requires. Return to the user's
original task after setup or the usable fallback.
