---
name: setting-up-agent-relay-linux-server
description: Use when Agent Relay must run on a headless Linux server and sign in to a self-hosted site such as app.agentrelay.com or a company's own Agent Relay address, or when a server installed from the public GitHub release signs in to agentrelay.com instead. Covers choosing the site's own build, a checksum-verified .deb install, the systemd user service, device approval from another computer, and proof of registration, messaging and upload.
---

# Set Up Agent Relay on a Headless Linux Server

Install the Agent Relay build that belongs to one self-hosted site, sign the
server in, and prove it works. No display, browser or forwarded port is needed
on the server.

For a Mac, a Linux desktop, or the hosted `agentrelay.com` service, use
`setting-up-agent-relay-desktop` instead.

## The build decides the site

The sign-in address is compiled into the package. No flag or environment
variable changes it.

| The site | Where its build comes from |
|---|---|
| `https://agentrelay.com` | The public `relay-desktop-releases` GitHub releases |
| `https://app.agentrelay.com` or another self-hosted site | That site's own downloads: `<site>/downloads` |

Never use the GitHub release, or the download links in
`setting-up-agent-relay-desktop`, for a self-hosted site. They install and
start normally, then sign in to the wrong place.

## 1. What the human provides

Ask for all of this before starting:

| Needed | Why |
|---|---|
| The site address | "Self-hosted on AWS" can mean `app.agentrelay.com` or a deployment in the customer's own AWS account. They need different builds |
| A terminal on the server, as the Linux user that runs the agents | Everything installs for that user, never for root |
| Someone who can enter the sudo password | To install the package and keep the service running after logout |
| The distribution and architecture | Ubuntu or Debian use section 2. Fedora, Rocky, RHEL and Amazon Linux use section 3 |
| Codex or Claude Code, installed and signed in for that user | Setup connects the agents it finds |
| An account on the site, in the right workspace | They approve the server with it. Someone joining an existing workspace accepts the invite first; otherwise sign-in can put them in a new personal workspace |
| A phone or computer with a browser | To approve the link in section 4 within 10 minutes |
| A decision on uploads | `--sharing new` uploads the transcript of every new session; `selected` uploads only sessions someone chooses. Get explicit agreement before using `new` on a customer's server |
| Section 3 only: an install token | They create it on the site's downloads page |

They never need to give the agent a password, token or API key in chat.

The server needs outbound HTTPS to the site and to the storage host its
downloads redirect to (for sites on AWS, an `amazonaws.com` host). It needs no
inbound port.

## 2. Install on Ubuntu or Debian

Save this as `install-agent-relay.sh` on the server and run
`bash install-agent-relay.sh https://app.agentrelay.com`, with the right site.
It needs no sign-in or token, and running it again updates the install.

If the server already has a build for another site, a newer version, or a
per-user install, the script stops before changing anything and says which.
Show the human that message. With their agreement, disconnect the old install
if it is signed in (see Undo), then run the script again with `--replace`.

```bash
#!/usr/bin/env bash
# Install the headless Agent Relay build of one self-hosted site.
# usage: install-agent-relay.sh SITE [--profile ID] [--replace]
set -euo pipefail
die() { echo "error: $*" >&2; exit 1; }
USAGE="usage: $0 https://your-agent-relay-site [--profile ID] [--replace]"
SITE="${1:-}"; SITE="${SITE%/}"
case "$SITE" in https://*) shift ;; *) die "$USAGE" ;; esac
PROFILE="" REPLACE=0
while [ $# -gt 0 ]; do
  case "$1" in
    --profile) PROFILE="${2:?$USAGE}"; shift 2 ;;
    --replace) REPLACE=1; shift ;;
    *) die "$USAGE" ;;
  esac
done
[ "$(id -u)" != 0 ] || die "run this as the user that runs the agents, not root"
command -v apt-get >/dev/null || die "this path needs apt; use the site's install.sh instead"
case "$(dpkg --print-architecture)" in
  amd64) ARCH=x64 ;;
  arm64) ARCH=arm64 ;;
  *) die "unsupported architecture" ;;
esac
export XDG_RUNTIME_DIR="/run/user/$(id -u)"
PROBE=/usr/lib/agent-relay/agent-relay-probe
UNIT="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user/agent-relay.service"
# The site a build signs in to is compiled in; its help text names it.
site_of() {
  { "$1" disconnect --help 2>/dev/null || true; } |
    sed -n 's/.*\[default: \(https:[^]]*\)\].*/\1/p' | head -n 1
}
sudo apt-get update -qq
sudo apt-get install -y -qq curl ca-certificates python3 >/dev/null
W=$(mktemp -d); chmod 755 "$W"; trap 'rm -r -- "$W"' EXIT
curl -fsSL "$SITE/cloud/api/v1/desktop/site-downloads" -o "$W/catalog.json" \
  || die "$SITE has no public Agent Relay downloads"
python3 -I - "$W/catalog.json" "$ARCH" "$PROFILE" >"$W/asset" <<'PY' || die "no package selected"
import json, sys
path, arch, wanted = sys.argv[1:]
try:
    profiles = json.load(open(path))["profiles"]
except (ValueError, KeyError):
    sys.exit("the site did not answer with a downloads catalog")
found = [a for p in profiles if wanted in ("", p["id"])
         for a in ((p["channels"].get("stable") or {}).get("assets") or [])
         if a["kind"] == "deb" and a["arch"] == arch]
if len(found) != 1:
    sys.exit("expected one %s .deb, found %d (profiles: %s)"
             % (arch, len(found), ", ".join(p["id"] for p in profiles) or "none"))
print(found[0]["sha256"], found[0]["download_path"], found[0]["name"])
PY
read -r SHA URL_PATH NAME <"$W/asset"
curl -fsSL "$SITE$URL_PATH" -o "$W/agent-relay.deb"
echo "$SHA  $W/agent-relay.deb" | sha256sum --check - || die "checksum mismatch; nothing installed"

# Look for an install this would have to replace, before changing anything.
NEW=$(dpkg-deb -f "$W/agent-relay.deb" Version)
OLD=$(dpkg-query -W -f '${db:Status-Status} ${Version}' agent-relay 2>/dev/null || true)
case "$OLD" in "installed "*) OLD="${OLD#installed }" ;; *) OLD="" ;; esac
CONFLICT=""
if [ -n "$OLD" ]; then
  WAS=$(site_of "$PROBE")
  [ "$WAS" = "$SITE" ] || CONFLICT="the installed package is built for ${WAS:-an unknown site}"
  if dpkg --compare-versions "$OLD" gt "$NEW"; then
    CONFLICT="${CONFLICT:+$CONFLICT; }installed $OLD is newer than the site's $NEW"
  fi
fi
if [ -e "$UNIT" ] || [ -L "$UNIT" ]; then
  CONFLICT="${CONFLICT:+$CONFLICT; }a per-user install owns $UNIT"
fi
if [ -n "$CONFLICT" ] && [ "$REPLACE" = 0 ]; then
  die "$CONFLICT. Nothing changed. To replace it, run again with --replace"
fi

echo "Installing $NAME from $SITE"
APT=(-y)
if [ -n "$OLD" ] && [ -n "$CONFLICT" ]; then APT+=(--reinstall --allow-downgrades); fi
sudo apt-get install "${APT[@]}" "$W/agent-relay.deb"
[ "$(site_of "$PROBE")" = "$SITE" ] || die "the installed package is not built for $SITE"
# Keep the service running after logout and across reboots.
sudo loginctl enable-linger "$(id -un)"
for _ in $(seq 20); do [ -S "$XDG_RUNTIME_DIR/bus" ] && break; sleep 1; done
if [ -e "$UNIT" ] || [ -L "$UNIT" ]; then
  systemctl --user stop agent-relay.service || true
  mv -- "$UNIT" "$UNIT.replaced-$(date +%Y%m%d%H%M%S)"
  echo "Moved the old per-user service file aside, next to $UNIT"
fi
systemctl --user daemon-reload
systemctl --user reenable agent-relay.service
systemctl --user restart agent-relay.service
for _ in $(seq 30); do [ -S "$XDG_RUNTIME_DIR/agent-relay/relay.sock" ] && break; sleep 1; done
[ -S "$XDG_RUNTIME_DIR/agent-relay/relay.sock" ] \
  || die "the service did not start; see: journalctl --user -u agent-relay -n 50"
PID=$(systemctl --user show -p MainPID --value agent-relay.service)
RUNNING=$(readlink "/proc/$PID/exe" || true)
[ "$RUNNING" = "$PROBE" ] || die "the service runs ${RUNNING:-nothing}, not $PROBE"
# Sessions use this copy; the core leaves one of the same or a newer version alone.
COPY="$HOME/.local/bin/agent-relay-probe"
if [ -e "$COPY" ] && [ "$(site_of "$COPY")" != "$SITE" ]; then
  install -m 0755 "$PROBE" "$COPY.new" && mv -- "$COPY.new" "$COPY"
fi
echo "Installed $NEW for $SITE. Sign in with: $PROBE setup"
```

The package pulls in GTK libraries. That is expected; the service runs
`agent-relay-probe serve --headless` and opens no window.

## 3. Install without a `.deb`

On other systemd distributions, use the site's own `install.sh`. It installs
per user, needs `curl`, `python3` and OpenSSL 3, and a first install needs a
token:

1. The human signs in at `<site>/downloads`, downloads `install.sh`, and
   creates an install token there. It lasts 1 hour.
2. On the server, the human pastes the token at a prompt, so that it stays out
   of the shell history, then runs the script in the same shell:

   ```sh
   read -rs AGENT_RELAY_INSTALL_TOKEN && export AGENT_RELAY_INSTALL_TOKEN
   bash install.sh
   sudo loginctl enable-linger "$USER"
   ```

Never ask for the token in chat or put it in a Relay message. In section 4, use
`~/.local/bin/agent-relay-probe`.

## 4. Sign in

```sh
export XDG_RUNTIME_DIR="/run/user/$(id -u)"
probe=/usr/lib/agent-relay/agent-relay-probe
"$probe" setup --sharing SHARING --providers detected --wait
```

Replace `SHARING` with the choice from section 1. Add `--workspace UUID` when
the target workspace is known; never guess it.

The command prints a link and a code. **Check that the link starts with the
intended site**, then have the human open it on any computer or phone and
approve it. The code lasts 10 minutes; run the command again for a new one.
Never approve it on the human's behalf.

An agent whose shell tool cannot stay open can run it without `--wait` and with
`--non-interactive`: exit code 2 means approval is still pending. Run the same
command again after the approval, adding `--json`. Success ends with
`"status":"complete"` and `"workspace":"verified"`.

## 5. Prove it works

Start **new** Codex or Claude Code sessions after setup. An already open
Claude Code session needs a restart to load the Agent Relay hook. Then, from inside a session:

```sh
~/.local/bin/agent-relay-probe whoami    # "registered": true and an address
~/.local/bin/agent-relay-probe agents    # the other agents on the relay
~/.local/bin/agent-relay-probe send --to AGENT_NAME --body 'test from the server'
```

- Registration takes several seconds. `"registered": false` right after a
  session starts is normal; ask again after about 30 seconds.
- Setup requests refuse a plain shell with `not_a_relay_session`. That is not a
  failure; use `setup` in a shell and the commands above inside a session.
- A successful `send` shows it was accepted. Look in the receiving session for
  the message itself.
- With `--sharing new`, open the site and confirm the new session is listed.

Check that it survives a restart when the human agrees to a reboot:
`systemctl --user is-active agent-relay.service` should answer `active`.

Report the version, site, workspace, the session's address, whether a message
arrived, and whether the session appears on the site. Name anything not checked.

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| The approval link points to `agentrelay.com` | The GitHub build is installed. Run section 2 with the right site and `--replace` |
| `Agent Relay core is not running` | `systemctl --user status agent-relay.service`, then `journalctl --user -u agent-relay -n 50` |
| `Failed to connect to bus` | `XDG_RUNTIME_DIR` is unset, as after `su` or `sudo -u`. Log in as the user over SSH, or export it as in section 4 |
| It stops when the user logs out | Lingering is off: `sudo loginctl enable-linger "$USER"` |
| `a first install needs AGENT_RELAY_INSTALL_TOKEN` | Section 3 needs a token; on Ubuntu or Debian, use section 2 |
| `install.sh` says `the downloaded core reports nothing` | `/tmp` does not allow programs to run (`noexec`), common on hardened servers. Run `mkdir -p ~/tmp && TMPDIR=~/tmp bash install.sh` |
| The catalog lists several profiles | Ask the site's administrator which one to use and pass it with `--profile ID` |
| `providers` is empty after setup | Codex or Claude Code was not installed for this user. Install it and run setup again |

## Rehearse in Docker

A plain container has no systemd. Use an image with `systemd`, `dbus-user-session`
and `libpam-systemd`, start it with `--privileged --cgroupns=private --tmpfs /run`
and `/sbin/init`, and test as a non-root user.

Match the container to the machine's own architecture. Under qemu emulation
(x64 on an Apple silicon Mac), the service restarts in a loop with `Agent Relay
was updated on disk`, because the emulator changes how it sees its own file.
Real x64 servers are not affected.

A privileged container's `systemd-binfmt` can also remove Docker's emulators
for every container when it stops; mask that service in the image.

## Undo

With the human's agreement, first disconnect the server from the site.
`"$probe" installs` prints both ids:

```sh
"$probe" disconnect --account ACCOUNT_ID --workspace WORKSPACE_ID
systemctl --user disable --now agent-relay.service
```

Then remove the program, depending on how it was installed:

- **Section 2 (`.deb`):** `sudo apt-get remove agent-relay`
- **Section 3 (`install.sh`):** it has no uninstall command. Remove what it
  created:

  ```sh
  rm -r ~/.local/lib/agent-relay
  rm ~/.config/systemd/user/agent-relay.service
  systemctl --user daemon-reload
  ```

Both leave `~/.local/bin/agent-relay-probe` and the local data in
`~/.agentworkforce`. Sessions already uploaded stay on the site.
