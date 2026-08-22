"""Trade-window Accept button cooldown (MM2: 5s, resets on offer change)."""

from __future__ import annotations

from dataclasses import dataclass, field

from agent.clock import Clock, SystemClock
from agent.templates_registry import ACCEPT_COOLDOWN_S


@dataclass
class AcceptCooldown:
    """Tracks the MM2 Accept-button cooldown.

    Semantics (from live captures / operator notes):
    - Adding or removing an item on **either** side (your offer / their offer)
      starts or **resets** a 5 second cooldown.
    - Accept must not be tapped while ``can_accept()`` is False.
    """

    clock: Clock = field(default_factory=SystemClock)
    duration_s: float = ACCEPT_COOLDOWN_S
    _last_change_at: float | None = field(default=None, init=False, repr=False)

    def note_offer_change(self, *, side: str | None = None) -> None:
        """Record that your_offer or their_offer changed (add or remove)."""
        if side is not None and side not in ("your_offer", "their_offer", "either"):
            raise ValueError(f"side must be your_offer|their_offer|either, got {side!r}")
        self._last_change_at = self.clock.now()

    def clear(self) -> None:
        """Clear cooldown tracking (e.g. trade window closed)."""
        self._last_change_at = None

    def remaining(self) -> float:
        if self._last_change_at is None:
            return 0.0
        elapsed = self.clock.now() - self._last_change_at
        return max(0.0, self.duration_s - elapsed)

    def can_accept(self) -> bool:
        return self.remaining() <= 0.0

    def wait_until_ready(self) -> float:
        """Sleep until ready; returns seconds slept (0 if already ready)."""
        left = self.remaining()
        if left <= 0:
            return 0.0
        self.clock.sleep(left)
        return left
