---
name: writing-slack-task-flows
description: Use when authoring and deploying a hosted Agent Relay flow that accepts a Slack task mention, plans and assigns work with real agents, reviews and repairs the artifact, requests Slack approval, and reports the result in the source thread.
---

# Writing Slack task flows

Use this skill to turn a repeatable Slack task into a hosted Relayflows
TypeScript workflow. A single reviewed deployment runs a fresh plan from each
admitted Slack message.

1. Read [writing-relayflows](../writing-relayflows/SKILL.md) for current SDK
   signatures and hosted input validation. If installed separately, use the
   [repository guide](https://github.com/AgentWorkforce/skills/blob/main/skills/writing-relayflows/SKILL.md).
2. Start from the Slack task flow in the reviewed Flows checkout,
   `examples/slack-task-flow/task.flow.ts`. The [pilot runbook](https://github.com/AgentWorkforce/flows/tree/b16a3389fc94c64235bb791e54a70dad7fd79b5f/examples/slack-task-flow)
   shows the deployment configuration and two synthetic tasks. Keep the hosted
   source self-contained. Choose a bounded artifact contract for the task.
3. Confirm the Cloud Slack connection, connected repo, Codex credentials, exact
   channel, permitted Slack sender and human approver. Match the provider's
   normalized input and corroborate the original top-level message using its
   exact mounted record. Decline unless that record's human author ID is
   allowlisted and its channel, timestamp and body match. Run this check before
   calling any agent. Use one explicit mention prefix and a channel-filtered
   deployment to avoid starting from ordinary discussion or bot replies.
4. Have a real lead agent produce a checked task plan and assignments, a coder
   produce an actual artifact, and an independent reviewer compare it to the
   task. Route rejected work to a bounded repair and fresh review. Use a
   deterministic check where the artifact has an executable contract. Post each
   handoff into the source thread as a journaled `f.slack.reply`.
5. Use native `f.human` with the deploy approver. Ask that user to reply
   `yes` or `no` in the source thread. Deliver the approved artifact and a
   done/next/blocked summary there. For the first reply, use the Cloud dashboard
   URL from the validated `FLOWS_CLOUD_URL` and `RELAYFLOW_V2_CLOUD_RUN_ID`
   supplied by the hosted executor, as in the pilot source.
6. Once authorized, deploy the reviewed source and verify the listener. Set
   the variables from the approved workspace and reviewed checkout:

   ```sh
   flows deploy "$FLOW_FILE" --repo "$FLOW_REPO" \
     --on "slack:channel=$SLACK_CHANNEL,contains=<@$SLACK_BOT_USER> $TASK_PREFIX" \
     --approver "$SLACK_APPROVER" --agents codex --name "$FLOW_NAME" --no-connect
   flows deployments --json
   ```

   Use two real Slack runs on fictional data, one
   containing a faulty draft for the reviewer to send back. Capture both run IDs,
   thread permalinks, the dashboard links and final statuses. A Slack delivery
   alone confirms ingress. Look for the real agent steps, the human park and
   resume, and the final reply to confirm the full path.

If the runner fails while setting up Relayfile, capture the host run ID and
error. The channel filter limits which event starts the flow. Narrowing a read
in the flow body does not narrow an earlier Cloud bootstrap mirror.
