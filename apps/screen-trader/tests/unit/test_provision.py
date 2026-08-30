from __future__ import annotations

from unittest.mock import MagicMock, patch

import pytest

from screen_trader.provision import (
    FROZEN_SETTINGS,
    ProvisionError,
    Provisioner,
    find_mumu_manager,
)


def test_find_mumu_manager_explicit_missing() -> None:
    with pytest.raises(ProvisionError):
        find_mumu_manager(r"C:\nope\MuMuManager.exe")


def test_provisioner_apply_and_verify_with_mocked_cli(tmp_path) -> None:
    fake_exe = tmp_path / "MuMuManager.exe"
    fake_exe.write_bytes(b"MZ")

    def fake_run(cmd, **kwargs):
        # setting -v 0 -k KEY [-val VAL]
        result = MagicMock()
        result.returncode = 0
        result.stderr = ""
        if "-val" in cmd:
            result.stdout = ""
            return result
        key = cmd[cmd.index("-k") + 1]
        # echo expected frozen value as JSON string
        want = FROZEN_SETTINGS[key]
        if want in ("true", "false"):
            result.stdout = want
        elif want.isdigit():
            result.stdout = want
        else:
            result.stdout = f'"{want}"'
        return result

    with patch("screen_trader.provision.subprocess.run", side_effect=fake_run):
        p = Provisioner(manager=fake_exe, instance=0)
        result = p.provision()
    assert result.ok
    assert result.mismatches == {}
