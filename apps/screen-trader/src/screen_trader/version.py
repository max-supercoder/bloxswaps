"""What build this process is running, as the backend compares it."""

from __future__ import annotations

import os

from screen_trader import __version__

# Set by whatever launches the agent, to the commit the host checked out.
BUILD_ENV_VAR = "SCREEN_TRADER_BUILD"


def agent_version() -> str:
    """The deployed build, falling back to the package version.

    ``__version__`` is hand-bumped, so it stays equal across two different
    deploys and cannot answer "is this bot running the code we shipped". The
    launcher stamps the real answer; the semver is only for a process started
    by hand.
    """
    return os.environ.get(BUILD_ENV_VAR, "").strip() or __version__
