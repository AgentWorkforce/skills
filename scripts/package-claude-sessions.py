#!/usr/bin/env python3
"""Package the fixed Cloud and AWS production Claude plugins without running them."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import zipfile


DESTINATIONS = {
    "agent-relay-sessions": "https://agentrelay.com/cloud/api/v1/mcp/shared-sessions",
    "agent-relay-sessions-aws": "https://api.public.agentrelay.com/cloud/api/v1/mcp/shared-sessions",
}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, required=True)
    output = parser.parse_args().output_dir.resolve()
    root = Path(__file__).resolve().parents[1]
    output.mkdir(parents=True, exist_ok=True)
    if (output / "packages.json").exists():
        raise SystemExit("Preserve the existing package evidence; choose a new output directory")
    catalog = json.loads((root / ".claude-plugin/marketplace.json").read_text())
    packages = []
    for name, destination in DESTINATIONS.items():
        source = root / "plugins/claude" / name
        manifest = json.loads((source / ".claude-plugin/plugin.json").read_text())
        assert manifest["name"] == name
        entries = [entry for entry in catalog["plugins"] if entry["name"] == name]
        assert len(entries) == 1 and entries[0]["version"] == manifest["version"]
        servers = json.loads((source / ".mcp.json").read_text())["mcpServers"]
        expected_server = {"type": "http", "url": destination}
        if name == "agent-relay-sessions-aws":
            expected_server["oauth"] = {"scopes": "relay:mcp relay:history"}
        assert servers == {name: expected_server}
        assert not manifest.get("hooks") and not (source / "hooks").exists()
        files = sorted(path for path in source.rglob("*") if path.is_file())
        assert files and not any(path.is_symlink() for path in source.rglob("*"))
        archive = output / (name + "-" + manifest["version"] + ".zip")
        if archive.exists():
            raise SystemExit("Preserve the existing archive: " + archive.name)
        members = []
        with zipfile.ZipFile(archive, "x", compression=zipfile.ZIP_DEFLATED) as bundle:
            for path in files:
                relative = path.relative_to(source).as_posix()
                data = path.read_bytes()
                item = zipfile.ZipInfo(relative, date_time=(1980, 1, 1, 0, 0, 0))
                item.compress_type = zipfile.ZIP_DEFLATED
                item.external_attr = 0o100644 << 16
                bundle.writestr(item, data)
                members.append({"path": relative, "sha256": hashlib.sha256(data).hexdigest()})
        with zipfile.ZipFile(archive) as bundle:
            assert bundle.testzip() is None
            assert sorted(bundle.namelist()) == [member["path"] for member in members]
            assert all(hashlib.sha256(bundle.read(member["path"])).hexdigest() == member["sha256"]
                       for member in members)
        packages.append({"name": name, "version": manifest["version"], "endpoint": destination,
                         "archive": archive.name, "sha256": hashlib.sha256(archive.read_bytes()).hexdigest(),
                         "files": members})
    result = {"source_commit": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root, text=True).strip(),
              "packages": packages}
    (output / "packages.json").write_text(json.dumps(result, indent=2) + "\n")
    print(json.dumps({"output": str(output), "packages": [
        {key: value for key, value in package.items() if key != "files"} for package in packages]}))


if __name__ == "__main__":
    main()
