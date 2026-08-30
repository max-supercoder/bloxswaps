from __future__ import annotations

import numpy as np
from types import SimpleNamespace
from unittest.mock import patch

from screen_trader.driver_kotone import (
    KotoneDriver,
    KotoneDriverConfig,
    instance_android_ready,
    resolve_kotone_instance_id,
)


def test_resolve_fills_instance_from_serial_when_omitted() -> None:
    cfg = KotoneDriverConfig(serial="127.0.0.1:16416", instance_id=None)
    assert resolve_kotone_instance_id(cfg) == "1"


def test_resolve_overrides_stale_zero_when_flag_true() -> None:
    cfg = KotoneDriverConfig(
        serial="127.0.0.1:16416",
        instance_id="0",
        resolve_instance_from_adb=True,
    )
    assert resolve_kotone_instance_id(cfg) == "1"


def test_resolve_keeps_explicit_instance_when_flag_false() -> None:
    cfg = KotoneDriverConfig(
        serial="127.0.0.1:16416",
        instance_id="0",
        resolve_instance_from_adb=False,
    )
    assert resolve_kotone_instance_id(cfg) == "0"


def test_resolve_defaults_to_zero_without_serial() -> None:
    cfg = KotoneDriverConfig(instance_id=None, serial=None)
    assert resolve_kotone_instance_id(cfg) == "0"


def test_resolve_uses_injected_manager_info() -> None:
    cfg = KotoneDriverConfig(
        serial="127.0.0.1:16416",
        instance_id=None,
        manager_info={
            "1": {"index": "1", "adb_port": 16416, "name": "adb1"},
        },
    )
    assert resolve_kotone_instance_id(cfg) == "1"


def test_instance_ready_when_manager_running() -> None:
    inst = SimpleNamespace(running=lambda: True)
    assert instance_android_ready(inst, "127.0.0.1:16416") is True


def test_instance_ready_when_adb_boot_completed_despite_manager() -> None:
    inst = SimpleNamespace(running=lambda: False)
    with patch("screen_trader.driver_kotone.adb_sys_boot_completed", return_value=True):
        assert instance_android_ready(inst, "127.0.0.1:16416") is True


def test_instance_not_ready_when_manager_and_adb_disagree_false() -> None:
    inst = SimpleNamespace(running=lambda: False)
    with patch("screen_trader.driver_kotone.adb_sys_boot_completed", return_value=False):
        assert instance_android_ready(inst, "127.0.0.1:16416") is False


def _driver(backend: str, frame) -> KotoneDriver:
    """A driver without a connection: only screenshot() is under test."""
    driver = object.__new__(KotoneDriver)
    driver.config = KotoneDriverConfig(backend=backend)
    driver._device = SimpleNamespace(screenshot=lambda: frame)
    return driver


def test_frames_are_passed_through_as_bgr() -> None:
    # The templates and fixtures are BGR and nemu_ipc already delivers BGR.
    # Converting here was measured to break the one colour-sensitive template:
    # the decline button scored 0.648 against a 0.70 gate and the agent sat in
    # a trade window it could not leave.
    bgr = np.zeros((2, 2, 3), dtype=np.uint8)
    bgr[:, :, 0] = 30  # B
    bgr[:, :, 2] = 10  # R

    for backend in ("nemu_ipc", "adb"):
        out = _driver(backend, bgr).screenshot()
        assert out[0, 0, 0] == 30, f"{backend} must not reorder channels"
        assert out[0, 0, 2] == 10, f"{backend} must not reorder channels"
