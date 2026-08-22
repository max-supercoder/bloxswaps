"""MuMuManager provisioner — frozen settings apply + read-back (§23)."""

from __future__ import annotations

import json
import os
import subprocess
from dataclasses import dataclass
from pathlib import Path
from typing import Any

# Spec §23.2 — frozen settings applied via MuMuManager.
# Do NOT set resolution_mode / resolution_* here: on MuMu v5 (this host),
# custom 1920x1080 landed as Android 1080x1920 portrait and crushed the
# player window into a thin vertical strip. Leave display preset to MuMu UI.
FROZEN_SETTINGS: dict[str, str] = {
    "performance_cpu.custom": "4",
    "performance_mem.custom": "4",
    "max_frame_rate": "30",
    "show_frame_rate": "false",
    "system_volume_close": "true",
    "window_size_fixed": "true",
}

DEFAULT_MUMU_MANAGER_CANDIDATES = (
    Path(r"C:\Program Files\Netease\MuMuPlayer\nx_main\MuMuManager.exe"),
    Path(r"C:\Program Files\Netease\MuMuPlayer 12\nx_main\MuMuManager.exe"),
    Path(r"D:\Program Files\Netease\MuMuPlayer\nx_main\MuMuManager.exe"),
    Path(r"D:\Mumu\nx_main\MuMuManager.exe"),
)


class ProvisionError(Exception):
    """Provisioner / MuMuManager failure."""


def find_mumu_manager(explicit: str | Path | None = None) -> Path:
    if explicit:
        path = Path(explicit)
        if not path.is_file():
            raise ProvisionError(f"MuMuManager not found: {path}")
        return path
    env = os.environ.get("MUMU_MANAGER_PATH")
    if env:
        path = Path(env)
        if path.is_file():
            return path
        raise ProvisionError(f"MUMU_MANAGER_PATH not a file: {path}")
    for candidate in DEFAULT_MUMU_MANAGER_CANDIDATES:
        if candidate.is_file():
            return candidate
    raise ProvisionError("MuMuManager.exe not found; set MUMU_MANAGER_PATH")


@dataclass
class ProvisionResult:
    applied: dict[str, str]
    readback: dict[str, Any]
    mismatches: dict[str, tuple[Any, Any]]

    @property
    def ok(self) -> bool:
        return len(self.mismatches) == 0


class Provisioner:
    def __init__(
        self,
        manager: Path | None = None,
        instance: int = 0,
    ) -> None:
        self.manager = find_mumu_manager(manager)
        self.instance = instance

    def _run(self, *args: str) -> str:
        cmd = [str(self.manager), *args]
        completed = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            check=False,
        )
        if completed.returncode != 0:
            err = (completed.stderr or completed.stdout or "").strip()
            raise ProvisionError(
                f"MuMuManager failed ({completed.returncode}): {' '.join(cmd)} — {err}"
            )
        return (completed.stdout or "").strip()

    def apply_frozen(self, settings: dict[str, str] | None = None) -> dict[str, str]:
        applied = dict(settings or FROZEN_SETTINGS)
        for key, val in applied.items():
            self._run(
                "setting",
                "-v",
                str(self.instance),
                "-k",
                key,
                "-val",
                val,
            )
        return applied

    def read_setting(self, key: str) -> Any:
        out = self._run(
            "setting",
            "-v",
            str(self.instance),
            "-k",
            key,
        )
        if not out:
            return None
        try:
            parsed: Any = json.loads(out)
        except json.JSONDecodeError:
            return out
        # MuMuManager echoes {"key": value} — unwrap to the value.
        if isinstance(parsed, dict) and key in parsed and len(parsed) == 1:
            return parsed[key]
        if isinstance(parsed, dict) and len(parsed) == 1:
            return next(iter(parsed.values()))
        return parsed

    def readback(self, keys: dict[str, str] | None = None) -> dict[str, Any]:
        target = keys or FROZEN_SETTINGS
        return {key: self.read_setting(key) for key in target}

    def verify_frozen(self, settings: dict[str, str] | None = None) -> ProvisionResult:
        expected = dict(settings or FROZEN_SETTINGS)
        readback = self.readback(expected)
        mismatches: dict[str, tuple[Any, Any]] = {}
        for key, want in expected.items():
            got = readback.get(key)
            # MuMu may return JSON numbers/bools; normalize to string compare
            if _norm(got) != _norm(want):
                mismatches[key] = (want, got)
        return ProvisionResult(applied=expected, readback=readback, mismatches=mismatches)

    def provision(self, settings: dict[str, str] | None = None) -> ProvisionResult:
        applied = self.apply_frozen(settings)
        result = self.verify_frozen(applied)
        result.applied = applied
        return result


def _norm(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, (int, float)):
        if float(value).is_integer():
            return str(int(value))
        return str(value)
    text = str(value).strip().lower()
    # MuMu often returns "1920.000000"
    try:
        num = float(text)
        if num.is_integer():
            return str(int(num))
        return str(num)
    except ValueError:
        return text
