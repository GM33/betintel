"""Offline checks for the MLB startup entrypoint and scheduler imports."""
import ast
import importlib.util
import os
import pathlib
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
# No longer defined anywhere (removed in cf67773); callers must skip, not crash.
KNOWN_MISSING = {("mlb.models.predict_runs", "predict_runs_for_today")}


def _names(module):
    path = importlib.util.find_spec(module).origin
    tree = ast.parse(pathlib.Path(path).read_text())
    return {n.name for n in tree.body if isinstance(n, ast.FunctionDef)}


def test_pipeline_imports_name_real_functions():
    sys.path.insert(0, str(ROOT))
    for rel in ("mlb/startup.py", "mlb/scheduler/runner.py"):
        for node in ast.walk(ast.parse((ROOT / rel).read_text())):
            if not (isinstance(node, ast.ImportFrom) and node.module.startswith("mlb.")):
                continue
            for alias in node.names:
                if (node.module, alias.name) not in KNOWN_MISSING:
                    assert alias.name in _names(node.module), f"{rel}: {node.module}.{alias.name}"


def test_module_execution_runs_the_pipeline():
    # Nothing listens on this socket, so the hard migration step fails offline.
    env = {**os.environ, "DATABASE_URL": "postgresql://x@/x?host=/nonexistent"}
    proc = subprocess.run([sys.executable, "-m", "mlb.startup"], cwd=ROOT, env=env,
                          capture_output=True, text=True, timeout=60)
    assert proc.returncode != 0
    assert "migrations FAILED" in proc.stderr
