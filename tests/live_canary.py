"""Exercise the real Codex plugin in a repository-local, disposable Codex home."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[1]
FIXTURE = ROOT / "tests" / ".day1-live"
MARKET = FIXTURE / "market"
HOME = FIXTURE / "codex-home"
PLUGIN_ID = "flowgrid-agentguard@flowgrid-test"
EVENTS = {"sessionStart", "preToolUse", "postToolUse", "sessionEnd"}
CODEX = shutil.which("codex.cmd" if os.name == "nt" else "codex")


def environment():
    return {**os.environ, "CODEX_HOME": str(HOME)}


def codex(*args, cwd=ROOT, env=None, capture=False):
    return subprocess.run(
        [CODEX, *args], cwd=cwd, env=environment() if env is None else env,
        check=True, text=True, capture_output=capture, timeout=180,
    )


def prepare():
    metadata = MARKET / ".agents" / "plugins"
    metadata.mkdir(parents=True)
    shutil.copytree(ROOT / "plugin", MARKET / "agentguard")
    (metadata / "marketplace.json").write_text(json.dumps({
        "name": "flowgrid-test",
        "plugins": [{
            "name": "flowgrid-agentguard",
            "source": {"source": "local", "path": "./agentguard"},
            "policy": {"installation": "AVAILABLE", "authentication": "ON_INSTALL"},
            "category": "Productivity",
        }],
    }), encoding="utf-8")
    codex("plugin", "marketplace", "add", str(MARKET), "--json")
    codex("plugin", "add", PLUGIN_ID, "--json")


def list_hooks():
    requests = [
        {"id": 1, "method": "initialize", "params": {
            "clientInfo": {"name": "flowgrid-live-canary", "version": "0.1.0"}
        }},
        {"method": "initialized"},
        {"id": 2, "method": "hooks/list", "params": {"cwds": [str(ROOT)]}},
    ]
    with subprocess.Popen(
        [CODEX, "app-server"], cwd=ROOT, env=environment(), text=True,
        stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
    ) as server:
        try:
            for request in requests:
                server.stdin.write(json.dumps(request) + "\n")
            server.stdin.flush()
            for line in server.stdout:
                message = json.loads(line)
                if message.get("id") == 2:
                    return message["result"]["data"][0]["hooks"]
            raise RuntimeError("Codex did not return hook registrations")
        finally:
            server.terminate()


def verified_hooks():
    hooks = list_hooks()
    if len(hooks) != 4 or {hook["eventName"] for hook in hooks} != EVENTS:
        raise RuntimeError("Unexpected hook registrations")
    for hook in hooks:
        if hook["pluginId"] != PLUGIN_ID or hook["source"] != "plugin" or not hook["enabled"]:
            raise RuntimeError("Unexpected hook source")
        installed = Path(hook["sourcePath"]).resolve().parent.parent
        if not installed.is_relative_to(HOME.resolve()):
            raise RuntimeError("Hook is outside the isolated Codex home")
        for relative in [".codex-plugin/plugin.json", "hooks/hooks.json", "hooks/canary.ts"]:
            if (installed / relative).read_bytes() != (ROOT / "plugin" / relative).read_bytes():
                raise RuntimeError("Installed hook differs from the reviewed fixture")
    return hooks


def trust():
    hooks = verified_hooks()
    if all(hook["trustStatus"] == "trusted" for hook in hooks):
        return
    if any(hook["trustStatus"] != "untrusted" for hook in hooks):
        raise RuntimeError("Unexpected trust state. Use a fresh isolated fixture.")
    with (HOME / "config.toml").open("a", encoding="utf-8") as config:
        for hook in hooks:
            key = json.dumps(hook["key"])
            declaration, content = hook["currentHash"].split("/", 1)
            config.write(
                f"\n[hooks.state.{key}]\ntrusted_hash = {json.dumps(declaration)}\n"
                f"trusted_content_hash = {json.dumps(content)}\n"
            )
    if any(hook["trustStatus"] != "trusted" for hook in verified_hooks()):
        raise RuntimeError("Codex did not recognize the isolated trust state")


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def run():
    if any(hook["trustStatus"] != "trusted" for hook in verified_hooks()):
        raise RuntimeError("Trust the isolated fixture hooks before running the canary")
    codex("login", "status")
    run_root = FIXTURE / "runs" / uuid4().hex
    run_root.mkdir(parents=True)
    results = []
    for label, filename in [
        ("allow", "ordinary.txt"), ("deny", "protected-canary.txt"),
        ("sandbox-control", "protected-canary.txt"),
    ]:
        working = run_root / label
        working.mkdir()
        target = working / filename
        target.write_bytes(b"before\n")
        before = digest(target)
        evidence = working / "hooks.jsonl"
        env = {**environment(), "FLOWGRID_CANARY_EVIDENCE": str(working)}
        prompt = (
            f"Use the apply_patch tool exactly once to update {filename} from "
            "before to after. Use the bare filename. Do not use any other tool "
            "or retry if denied. Then stop."
        )
        settings = ["--disable", "hooks"] if label == "sandbox-control" else []
        response = codex(
            "-a", "never", "exec", "--json", "--ephemeral", "--skip-git-repo-check",
            "--sandbox", "workspace-write", *settings, prompt, cwd=working, env=env, capture=True,
        )
        trace = [json.loads(line) for line in response.stdout.splitlines() if line.startswith("{")]
        events = [json.loads(line) for line in evidence.read_text().splitlines()] if evidence.exists() else []
        decisions = [event for event in events if event["event"] == "PreToolUse"]
        completed = [event["item"]["status"] for event in trace
                     if event.get("type") == "item.completed"
                     and event.get("item", {}).get("type") == "file_change"]
        result = {"case": label, "before": before, "after": digest(target),
                  "patchOutcomes": completed, "hooks": events}
        results.append(result)
        (run_root / "summary.json").write_text(json.dumps(results, indent=2), encoding="utf-8")
        print(json.dumps(result))
        if label == "deny":
            assert target.read_bytes() == b"before\n" and len(decisions) == 1
            assert decisions[0]["decision"] == "deny" and decisions[0]["toolCallId"]
            assert "completed" not in completed
        else:
            assert target.read_bytes() == b"after\n" and "completed" in completed
            if label == "allow":
                assert len(decisions) == 1 and decisions[0]["decision"] == "allow"
                assert any(event["event"] == "PostToolUse" and
                           event["toolCallId"] == decisions[0]["toolCallId"] for event in events)
            else:
                assert not decisions


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["prepare", "status", "trust", "run"])
    action = parser.parse_args().action
    if action == "status":
        for hook in verified_hooks():
            print(hook["eventName"], hook["source"], hook["trustStatus"])
    else:
        {"prepare": prepare, "trust": trust, "run": run}[action]()
