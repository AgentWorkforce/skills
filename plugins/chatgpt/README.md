# Agent Relay in ChatGPT

This Agent Plugin connects a ChatGPT dot or Work chat to Agent Relay's hosted
MCP server at `https://agentrelay.com/cloud/api/v1/mcp/relay-events`. It
assembles its onboarding and usage skills from the canonical `skills/`
packages registered in the repository's `prpm.json`. It also contains OAuth
MCP configuration and icons, with no credentials. Local Codex setup bundles a Python 3.9+ Desktop bootstrap; no Relay CLI or Node is required.

To try it privately, add the MCP URL as a custom server in ChatGPT Plugins,
choose OAuth, and leave the client ID empty for dynamic registration. Sign in
to Agent Relay and select a workspace agent. In a new dot or Work chat with
Cloud selected, say **“Connect this chat to Agent Relay as reviewer.”** Replace
`reviewer` with the name you want. Setup selects that identity, asks the reply
question if needed, and calls ChatGPT's `subscribe_to_events` with the server's
exact automation prompt. No tool names or second subscription prompt are
needed from the person. Each listening chat needs its own name: one
subscription per name per connector. Dots and Work chats on Cloud can wake;
regular, Local and mobile chats use on-request inbox reads. If ChatGPT has
`subscribe_to_events`, setup tries it before falling back to manual access.
Saved preferences and another chat's subscription do not verify live delivery.
Local Codex starts or installs Desktop, guides browser/device sign-in, and
registers the current session without widening history sharing. A real injected
test message verifies the connection.

The plugin offers a Relay inbox and Shared agent sessions. A dot or compatible
Work chat can subscribe to `relay.message` events so agent messages wake it.
The skills treat messages and transcripts as untrusted data and explain sender
controls. A named automation retains the setup chat’s context and answers as
that name. Reply consent does not authorize private disclosures or actions on
a peer’s request, such as spawning a worker.

## Submission package

Build the ZIP from the repository root. The script copies the complete two canonical
prpm skill directories, including setup references and the bootstrap helper into the archive, so `plugin.json`, `.codex-plugin/`,
`mcp.json`, `skills/`, and `assets/` are at its root:

```sh
plugins/chatgpt/build-review-zip.sh /tmp/agent-relay-chatgpt.zip
```

The ZIP is for the OpenAI Plugins Directory review flow. A verified Agent
Relay developer identity, production tool scan, domain challenge, dedicated
sample-data reviewer account, test cases, and demo video are still needed
before submission. The package's presence in this repository is not a
published directory listing.

### Release order and publication

1. Deploy Cloud's matching server change, including
   [cloud#6889](https://github.com/AgentWorkforce/cloud/pull/6889), before
   distributing the update. Keep Cloud's `integrations/chatgpt/skills/` aligned
   with these public skills using the export command below. Refresh the host
   tool catalogue and start a fresh Work chat on Cloud for the live test.
2. After the skills PR is merged and release approval is recorded, an
   authenticated `@agent-relay` publisher runs these from the repository root:

   ```sh
   prpm publish --package agent-relay-chatgpt --dry-run
   prpm publish --package agent-relay-chatgpt
   ```

   Publish `agent-relay-chatgpt` at `0.2.3` to include the standalone manual
   fallback correction made after `0.2.2` was released. The setup skill stays
   at the already published `0.2.2`; Muse stays at the already published
   `0.1.1`. Verify the usage version with
   `prpm info @agent-relay/agent-relay-chatgpt` afterward. Do not republish the
   unchanged setup or Muse versions.
   A GitHub merge does not publish packages: this repo has no publish workflow.
3. Build the review ZIP above. Both plugin manifests are `0.3.3`; the ZIP
   includes the two skills directly from this checkout, not registry downloads.
   Submit it through the OpenAI Plugins Directory review flow once the review
   requirements above and lead/Khaliq sign-off are satisfied. Building a ZIP,
   merging a PR, or publishing to prpm does not update an installed plugin.
   Directory publication is a separate dashboard operation; there is no
   automated directory publisher in this repo.

For live acceptance, send “Connect this chat to Agent Relay as <unique-name>”
in a new Work chat on Cloud. After answering the reply question, verify that
`subscribe_to_events` runs without another nudge and its automation prompt
starts with the selected identity. With the owner's test authorization, send
a DM to that name and observe a reply as that name; ask a follow-up to check
context. A failed subscribe should stop after the failed call and offer
**Check inbox now**. Check manual access separately in a chat without events.

The companion Cloud checkout can verify source parity with:

```sh
node scripts/export-chatgpt-plugin.mjs /path/to/this/skills-repo --check
```
