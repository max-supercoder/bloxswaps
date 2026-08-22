# Unknown-scene captures

When the MuMu screen agent cannot map a frame to a known scene (`unknown` /
classifier miss), it saves a timestamped PNG here (plus an optional `.txt`
sidecar with reason, scene label, serial, timestamp).

Policy (test mode): **save + log + continue** — do not abort the poll loop.
Helper: `agent.unknown_scene.capture_unknown`.

Alternate live dir (if overridden): `%TEMP%\bloxswaps_live\unknown\`.
