"""KotoneDriver — sole production transport module (spec §6 / C1)."""

from __future__ import annotations

import os
import subprocess
from dataclasses import dataclass, field
from typing import Any, Literal

import numpy as np

from agent.driver import (
    DriverConnectionError,
    DriverInputError,
    DriverScreenshotError,
    DriverTimeoutError,
    assert_screenshot_contract,
)
from agent.mumu_map import resolve_instance_id

Backend = Literal["adb", "nemu_ipc", "uiautomator2"]


@dataclass
class KotoneDriverConfig:
    # None → resolve from serial when present, else ``"0"``.
    instance_id: str | None = None
    backend: Backend = "nemu_ipc"
    serial: str | None = None  # e.g. 127.0.0.1:16384
    # When True (default) and serial is set, overwrite instance_id from the ADB map
    # so a stale default ``"0"`` cannot shadow adb1 (16416 → ``"1"``).
    resolve_instance_from_adb: bool = True
    target_package_name: str | None = "com.roblox.client"
    timeout: float = 30.0
    # D1 contract is tablet.1 landscape (1600×900); set True once frames are normalized.
    enforce_d1_shape: bool = False
    # Prefer MuMuManager ``info`` JSON when resolving; tests can inject a dict.
    manager_info: dict[str, Any] | None = field(default=None, repr=False)
    fetch_manager_info: bool = False


def resolve_kotone_instance_id(config: KotoneDriverConfig) -> str:
    """Pick MuMu instance id from config + optional ADB serial mapping."""
    if config.serial and (
        config.instance_id is None or config.resolve_instance_from_adb
    ):
        return resolve_instance_id(
            config.serial,
            manager_info=config.manager_info,
            fetch_manager=config.fetch_manager_info,
        )
    if config.instance_id is not None:
        return config.instance_id
    return "0"


def _default_adb_path() -> str:
    env = os.environ.get("ADB_PATH")
    if env:
        return env
    try:
        from agent.provision import find_mumu_manager

        manager = find_mumu_manager()
        sibling = manager.parent / "adb.exe"
        if sibling.is_file():
            return str(sibling)
    except Exception:  # noqa: BLE001 — best-effort discovery
        pass
    return "adb"


def adb_sys_boot_completed(serial: str, adb_path: str | None = None) -> bool:
    """True when ``adb shell getprop sys.boot_completed`` reports ``1``."""
    adb = adb_path or _default_adb_path()
    try:
        completed = subprocess.run(
            [adb, "-s", serial, "shell", "getprop", "sys.boot_completed"],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            check=False,
            timeout=10,
        )
    except (OSError, subprocess.TimeoutExpired):
        return False
    return (completed.stdout or "").strip() == "1"


def _serial_for_instance(config: KotoneDriverConfig, instance: Any) -> str | None:
    if config.serial:
        return config.serial
    ip = getattr(instance, "adb_ip", None) or "127.0.0.1"
    port = getattr(instance, "adb_port", None)
    if port is None:
        return None
    return f"{ip}:{port}"


def instance_android_ready(instance: Any, serial: str | None) -> bool:
    """Ready if Manager says Android started, or ADB reports boot_completed=1."""
    if instance.running():
        return True
    if serial and adb_sys_boot_completed(serial):
        return True
    return False


class KotoneDriver:
    """Wraps kotonebot MuMu12 v5 Device behind the Driver protocol."""

    def __init__(self, config: KotoneDriverConfig | None = None) -> None:
        self.config = config or KotoneDriverConfig()
        self.config.instance_id = resolve_kotone_instance_id(self.config)
        self._device = self._connect()

    def _connect(self) -> Any:
        try:
            from kotonebot.client.host.mumu12_host import (
                Mumu12V5Host,
                MuMu12HostConfig,
            )
            from kotonebot.client.host.protocol import AdbHostConfig
        except ImportError as exc:
            raise DriverConnectionError(
                "kotonebot not installed — use Python 3.12 + pip install '.[android]'"
            ) from exc

        if not Mumu12V5Host.installed():
            raise DriverConnectionError("MuMu Player 12 v5 not found")

        instance_id = self.config.instance_id or "0"
        instance = Mumu12V5Host.query(id=instance_id)
        if instance is None:
            raise DriverConnectionError(
                f"MuMu instance id={instance_id!r} not found"
            )
        serial = _serial_for_instance(self.config, instance)
        if not instance_android_ready(instance, serial):
            raise DriverConnectionError(
                f"MuMu instance {instance_id} Android not started"
            )

        backend = self.config.backend
        try:
            if backend == "nemu_ipc":
                host_cfg = MuMu12HostConfig(
                    timeout=self.config.timeout,
                    target_package_name=self.config.target_package_name,
                )
                device = instance.create_device("nemu_ipc", host_cfg)
            else:
                host_cfg = AdbHostConfig(timeout=self.config.timeout)
                device = instance.create_device(backend, host_cfg)
            device.start()
            return device
        except Exception as exc:  # noqa: BLE001 — normalize at boundary
            raise DriverConnectionError(str(exc)) from exc

    def _translate(self, exc: BaseException) -> DriverConnectionError | DriverTimeoutError | DriverInputError | DriverScreenshotError:
        name = type(exc).__name__
        msg = str(exc)
        if "Timeout" in name or "timeout" in msg.lower():
            return DriverTimeoutError(msg)
        if "screenshot" in msg.lower() or "Screenshot" in name:
            return DriverScreenshotError(msg)
        if any(k in msg.lower() for k in ("click", "touch", "swipe", "input")):
            return DriverInputError(msg)
        return DriverConnectionError(msg)

    def screenshot(self) -> np.ndarray:
        try:
            frame = self._device.screenshot()
        except Exception as exc:  # noqa: BLE001
            raise self._translate(exc) from exc
        arr = np.asarray(frame)
        # Left in BGR on purpose. The templates, the fixtures and every
        # cv2.cvtColor(..., BGR2HSV) in the agent are BGR, and nemu_ipc already
        # hands back BGR: the decline button crop reads [26, 24, 207] here and
        # in tests/fixtures/live800/live1.png, matching its template at 1.000.
        # The adb helper is the one that returns RGB, which is why a colour
        # template can pass in tests and miss the same button live.
        if self.config.enforce_d1_shape:
            return assert_screenshot_contract(arr)
        if arr.dtype != np.uint8 or arr.ndim != 3 or arr.shape[2] != 3:
            raise DriverScreenshotError(f"bad screenshot array: shape={arr.shape} dtype={arr.dtype}")
        return arr

    def tap(self, x: int, y: int) -> None:
        try:
            self._device.click(x, y)
        except Exception as exc:  # noqa: BLE001
            raise self._translate(exc) from exc

    def swipe(
        self, x1: int, y1: int, x2: int, y2: int, duration_ms: int
    ) -> None:
        try:
            self._device.swipe(x1, y1, x2, y2, duration_ms / 1000.0)
        except TypeError:
            try:
                self._device.swipe(x1, y1, x2, y2)
            except Exception as exc:  # noqa: BLE001
                raise self._translate(exc) from exc
        except Exception as exc:  # noqa: BLE001
            raise self._translate(exc) from exc

    def key_back(self) -> None:
        try:
            # AndroidDevice command path
            if hasattr(self._device, "shell"):
                self._device.shell("input keyevent 4")
            else:
                raise DriverInputError("key_back not supported on this backend wiring")
        except DriverInputError:
            raise
        except Exception as exc:  # noqa: BLE001
            raise self._translate(exc) from exc

    def ocr(self, frame: np.ndarray, region: Any) -> list[Any]:
        # Phase 0: optional; RapidOCR available via kotonebot stack in spikes
        return []

    def dump_hierarchy(self) -> str | None:
        try:
            import uiautomator2 as u2

            serial = self.config.serial
            if not serial:
                from kotonebot.client.host.mumu12_host import Mumu12V5Host

                inst = Mumu12V5Host.query(id=self.config.instance_id)
                if inst is None or inst.adb_port is None:
                    return None
                serial = f"{inst.adb_ip}:{inst.adb_port}"
            d = u2.connect(serial)
            return d.dump_hierarchy()
        except Exception:  # noqa: BLE001
            return None

    def current_package(self) -> str | None:
        try:
            return self._device.current_package()
        except Exception as exc:  # noqa: BLE001
            raise self._translate(exc) from exc

    def app_info(self, package: str) -> dict | None:
        try:
            # best-effort via adb shell dumpsys
            if hasattr(self._device, "shell"):
                out = str(self._device.shell(f"dumpsys package {package} | head -n 40"))
                return {"package": package, "raw_head": out[:500], "version": None}
            return {"package": package}
        except Exception:  # noqa: BLE001
            return None

    def screen_size(self) -> tuple[int, int]:
        """Return (width, height) — landscape frozen env is (1600, 900) tablet.1."""
        try:
            size = self._device.screen_size
            if callable(size):
                size = size()
            a, b = int(size[0]), int(size[1])
            # kotonebot sometimes reports portrait-ordered dims; normalize to W>=H for our freeze
            width, height = (a, b) if a >= b else (b, a)
            return (width, height)
        except Exception as exc:  # noqa: BLE001
            raise self._translate(exc) from exc

    def close(self) -> None:
        try:
            if hasattr(self._device, "stop"):
                self._device.stop()
        except Exception:  # noqa: BLE001
            pass
