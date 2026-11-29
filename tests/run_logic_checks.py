"""Run the focused, browser-free logic regression suite from any directory."""
from pathlib import Path
import argparse
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "docs/athletic/exact-plus"

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--log", type=Path)
    args = parser.parse_args()
    node = shutil.which("node")
    if not node:
        raise SystemExit("Node.js is required for JavaScript checks.")
    checks = [
        ("Food calculations and rendering", [node, "tests/food-logic.test.js"], APP),
        ("Food persistence", [sys.executable, "tests/food-storage.test.py"], APP),
        ("PULSE routes and drafts", [node, "--test", "tests/social-flow-state.test.cjs"], APP),
        ("CHOICE completion contract", [sys.executable, "tests/test_choice_completion_contract.py"], APP),
        ("Workout state and persistence", [sys.executable, "tests/test_train_logic.py"], APP),
        ("Orders, refunds, migration", [sys.executable, "tests/test_orders_logic.py"], ROOT),
    ]
    lines = ["RITM logic review — focused regression checks", "No physical-device, browser or remote-server result is implied.", ""]
    failed = []
    for name, command, cwd in checks:
        result = subprocess.run(command, cwd=cwd, text=True, capture_output=True)
        output = result.stdout + result.stderr
        lines.extend([name, output.rstrip(), f"Exit code: {result.returncode}", ""])
        print(f"{'PASS' if result.returncode == 0 else 'FAIL'}  {name}")
        if result.returncode:
            failed.append(name)
    javascript = sorted(APP.rglob("*.js"))
    syntax_failures = []
    for path in javascript:
        result = subprocess.run([node, "--check", str(path)], text=True, capture_output=True)
        if result.returncode:
            syntax_failures.append(str(path.relative_to(ROOT)))
            lines.extend([str(path), result.stdout + result.stderr])
    print(f"{'PASS' if not syntax_failures else 'FAIL'}  JavaScript syntax ({len(javascript)} files)")
    lines.append(f"JavaScript syntax: {len(javascript)} files; failures: {syntax_failures}")
    if args.log:
        args.log.parent.mkdir(parents=True, exist_ok=True)
        args.log.write_text("\n".join(lines), encoding="utf-8")
    return bool(failed or syntax_failures)

if __name__ == "__main__":
    raise SystemExit(main())
