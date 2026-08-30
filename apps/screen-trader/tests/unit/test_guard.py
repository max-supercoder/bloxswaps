import numpy as np

from screen_trader.driver import SCREEN_SHAPE
from screen_trader.guard import run_boot_check
from tests.harness.fake_driver import FakeDriver


def test_boot_check_passes_when_all_injected_signals_ok() -> None:
    driver = FakeDriver([np.zeros(SCREEN_SHAPE, dtype=np.uint8)])
    result = run_boot_check(
        driver,
        settings_ok=True,
        settings_readback={"resolution_width.custom": "1920"},
        sidebar_header_matched=True,
    )
    assert result.passed
    assert result.failures == []


def test_boot_check_fails_closed_without_sidebar_eval() -> None:
    driver = FakeDriver([np.zeros(SCREEN_SHAPE, dtype=np.uint8)])
    result = run_boot_check(driver, settings_ok=True)
    assert not result.passed
    assert any("lobby_anchor" in f for f in result.failures)
