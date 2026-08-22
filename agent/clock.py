"""Injectable clock (TR1) — wall clock by default; tests inject fakes."""

from __future__ import annotations

import time
from dataclasses import dataclass, field
from typing import Protocol


class Clock(Protocol):
    def now(self) -> float:
        """Seconds on this clock's timeline."""
        ...

    def sleep(self, seconds: float) -> None:
        ...


@dataclass
class SystemClock:
    """Production clock: time.time + time.sleep."""

    def now(self) -> float:
        return time.time()

    def sleep(self, seconds: float) -> None:
        time.sleep(seconds)


@dataclass
class FakeClock:
    """Deterministic clock for L0 tests — sleep advances now() without waiting."""

    _now: float = 0.0
    sleeps: list[float] = field(default_factory=list)

    def now(self) -> float:
        return self._now

    def sleep(self, seconds: float) -> None:
        if seconds < 0:
            raise ValueError("sleep seconds must be >= 0")
        self.sleeps.append(seconds)
        self._now += seconds
