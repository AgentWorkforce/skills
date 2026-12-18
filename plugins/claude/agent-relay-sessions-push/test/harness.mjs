// Test-only entry: runs the hook with a fake probe, digests and release folder
// passed in code. The shipped entry (web-session-start.sh) never reads these.
import { fileURLToPath } from "node:url";
import { run } from "../hooks/web-session-start.mjs";

const e = process.env;
const overrides = { entry: fileURLToPath(import.meta.url) };
if (e.TEST_PROBE) overrides.probe = e.TEST_PROBE;
if (e.TEST_RELEASE_BASE) overrides.base = e.TEST_RELEASE_BASE;
if (e.TEST_DIGESTS) overrides.digests = JSON.parse(e.TEST_DIGESTS);
await run(overrides);
