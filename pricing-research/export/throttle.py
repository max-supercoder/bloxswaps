#!/usr/bin/env python3
"""Rate-limit a pipe, in MB/s. Stdlib only — nothing to install.

    psql ... | ./throttle.py 20 | gzip > out.csv.gz

Backpressure is the entire mechanism: while this sleeps, the pipe buffer fills, psql
blocks writing to it, stops draining its socket, the TCP window closes, and the
server's scan stalls waiting to send. So the cap reaches all the way back to the
server's read rate — it is not just shaping what arrives here.

The trade-off is real and worth stating plainly. The same 19GB still gets read either
way; throttling spreads it out. Peak I/O contention with live traffic drops (the point),
but the query and its snapshot stay open proportionally longer. At 20 MB/s against a
125 MB/s gp3 baseline, that is ~16 minutes holding a snapshot instead of ~3 — fine for
autovacuum, which works on the scale of hours, and much gentler on concurrent queries.
"""

import signal
import sys
import time

CHUNK = 64 * 1024


def main() -> int:
    if len(sys.argv) != 2:
        sys.exit("usage: throttle.py <MB/s>")
    limit = float(sys.argv[1]) * 1024 * 1024
    if limit <= 0:
        sys.exit("rate must be > 0")

    src, dst = sys.stdin.buffer, sys.stdout.buffer
    start = time.monotonic()
    sent = 0

    while chunk := src.read(CHUNK):
        dst.write(chunk)
        sent += len(chunk)
        # Pace against elapsed time rather than sleeping a fixed amount per chunk, so a
        # slow server earns no credit to burst with later.
        drift = sent / limit - (time.monotonic() - start)
        if drift > 0:
            time.sleep(drift)

    dst.flush()
    return 0


if __name__ == "__main__":
    # Die quietly if the consumer goes away (gzip killed, pipeline interrupted) rather
    # than spraying a BrokenPipeError traceback into the middle of an export.
    signal.signal(signal.SIGPIPE, signal.SIG_DFL)
    sys.exit(main())
