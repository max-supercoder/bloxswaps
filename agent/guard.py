"""Boot check (§21) — fail closed, zero input responsibility on caller."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Protocol

from agent.driver import SCREEN_HEIGHT, SCREEN_WIDTH, assert_screenshot_contract


class BootCheckDriver(Protocol):
    def screen_size(self) -> tuple[int, int]: ...

    def screenshot(self) -> Any: ...

    def current_package(self) -> str | None: ...

    def app_info(self, package: str) -> dict | None: ...


@dataclass
class BootCheckResult:
    passed: bool
    failures: list[str] = field(default_factory=list)
    roblox_version: str | None = None
    settings_readback: dict[str, Any] | None = None


def run_boot_check(
    driver: BootCheckDriver,
    *,
    expect_package: str = "com.roblox.client",
    settings_readback: dict[str, Any] | None = None,
    settings_ok: bool | None = None,
    sidebar_header_matched: bool | None = None,
) -> BootCheckResult:
    """Enumerate §21 checks. Template match + MuMu read-back injected by caller
    until vision/provision live wiring exists."""
    failures: list[str] = []
    size = driver.screen_size()
    if size != (SCREEN_WIDTH, SCREEN_HEIGHT):
        failures.append(f"screen_size: want {(SCREEN_WIDTH, SCREEN_HEIGHT)}, got {size}")

    try:
        frame = driver.screenshot()
        assert_screenshot_contract(frame)
    except Exception as exc:  # noqa: BLE001 — collect as boot failure
        failures.append(f"screenshot/channel: {exc}")

    pkg = driver.current_package()
    if pkg != expect_package:
        failures.append(f"current_package: want {expect_package!r}, got {pkg!r}")

    info = driver.app_info(expect_package)
    version = None
    if not info:
        failures.append(f"app_info({expect_package}): missing")
    else:
        version = str(info.get("version") or info.get("versionName") or "")

    # Lobby anchor was historically sidebar_header; MuMu templates use lobby / lobby_button_*.
    if sidebar_header_matched is False:
        failures.append("lobby_anchor: template did not match")
    elif sidebar_header_matched is None:
        failures.append("lobby_anchor: not evaluated (no template yet)")

    if settings_ok is False:
        failures.append("mumu_settings_readback: mismatch")
    elif settings_ok is None and settings_readback is None:
        failures.append("mumu_settings_readback: not evaluated")

    return BootCheckResult(
        passed=len(failures) == 0,
        failures=failures,
        roblox_version=version,
        settings_readback=settings_readback,
    )
