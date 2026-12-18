#!/bin/sh
# SessionStart entrypoint for the agent-relay-sessions-push plugin.
# Does nothing outside Claude Code on the web (claude.ai/code). There it runs
# web-session-start.mjs, which is documented in this plugin's README under
# "What the hook does". It never fails the session.
[ "${CLAUDE_CODE_REMOTE:-}" = "true" ] || exit 0
command -v node >/dev/null 2>&1 || exit 0
root=${CLAUDE_PLUGIN_ROOT:-$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)}
exec node "$root/hooks/web-session-start.mjs" "$@"
