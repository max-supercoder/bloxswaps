# Emulator host scripts

Everything that runs on a MuMu emulator host: the restart bridge, the adb port mapping the whole fleet
depends on, provisioning, and a metrics read. All MuMu/host-specific knowledge lives here, host-side, so
the bot service only ever passes an `ip` + `adbPort`.

Install with `setup-host.ps1` — it is the only supported way to put these on a host, and it replaces the
ad-hoc copies earlier hosts kept at `C:\remap-adb.ps1` and `C:\ProgramData\remap-adb.ps1`.

## Why a host-side wrapper (and not the bot calling MuMuManager directly)

- MuMuManager lives on the emulator host, and its install path differs per host
  (`C:\Program Files\Netease\MuMuPlayer\...`, `D:\Program Files\Netease\...`, `D:\Mumu\...`).
- `MuMuManager control ... launch` **no-ops in session 0**, which is where an SSH session lands. The
  restart therefore has to run in the interactive logon session, via a scheduled task.

So: the bot SSHes and runs `restart-emulator.ps1` (session 0) → it triggers `MuMuRestartInstance`
(interactive) → that task resolves MuMuManager, checks adb-remote, and shuts down + relaunches.

## Files

| File | Session | Role |
|------|---------|------|
| `mumu-common.ps1` | — | Dot-sourced by the rest: port math, MuMuManager discovery, instance + listener lookup. |
| `restart-emulator.ps1` | 0 (SSH) | Drops a request, triggers the task, relays the result. |
| `mumu-restart-task.ps1` | interactive | Resolves MuMuManager, checks adb-remote, power-cycles, re-bridges. |
| `remap-adb.ps1` | 0 (`MuMuAdbRemap`, SYSTEM) | Keeps every emulator reachable on its stable adb port. |
| `host-metrics.ps1` | 0 (SSH) | One JSON object: host CPU/RAM/disk/GPU + per-emulator adb state. |
| `make-emulators.ps1` | interactive | Clones new emulators from the template. |
| `emulator-inventory.ps1` | 0 (SSH) | One JSON object: every instance's name, stable port, adb mode and fingerprint, plus the host's Template and next free index. |
| `provision-emulator.ps1` | 0 (SSH) | Queues a Provision/Rename/Delete job, triggers the task, prints its id; `-Action Status` reads the job back. |
| `provision-task.ps1` | interactive (`MuMuProvisionInstance`) | Clones, fingerprints, boots and verifies; also renames and deletes. Rewrites `provision-status.json` after every step. |
| `setup-host.ps1` | interactive, elevated | Installs all of the above to `C:\bloxswaps`, registers the three tasks, opens the firewall. |

`restart-emulator.ps1` prints one of: `OK`, `ADB_REMOTE_DISABLED`, `RESTART_TASK_BUSY`, `ERROR:<msg>`,
`TIMEOUT_WAITING_FOR_TASK`. The bot treats `ADB_REMOTE_DISABLED` as an alert-only case (v1) — a restart
can't restore adb, so it Discord-alerts a human instead of looping. `RESTART_TASK_BUSY` means the
singleton task was already power-cycling another instance and this one was never touched.

## Per-host setup (once)

1. Authorize the bot service's SSH public key for the host's Administrator user.
2. Copy this directory to the host, then in the logged-on Administrator session, elevated:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\setup-host.ps1
   ```

`-BotEgressIp` defaults to the AWS VPN egress the bot service dials from (**not** the bot host's own
address). It scopes the inbound adb firewall rule; pass it explicitly if that egress ever moves.

Re-run `setup-host.ps1` after changing anything in this directory — the host runs the installed copy in
`C:\bloxswaps`, not the repo.

## Bot host setup (once)

The bot service SSHes with `StrictHostKeyChecking=yes`, so each emulator host's key must already be in
the bot process user's `known_hosts` — a first-connect MITM is never silently trusted. Provision it once:

```powershell
ssh-keyscan <emulator-host-ip> | Out-File -Append "$env:USERPROFILE\.ssh\known_hosts" -Encoding ascii
```

## Bot service env vars

| Var | Default | Notes |
|-----|---------|-------|
| `EMULATOR_SSH_KEY_PATH` | _(unset)_ | Path to the private key on the bot host. **Required** — restarts are skipped with a clear error if unset. |
| `EMULATOR_SSH_USER` | `Administrator` | SSH user on the emulator hosts. |
| `SSH_PATH` | `ssh` | OpenSSH client binary. |

The wrapper path is **not** an env var — `setup-host.ps1` installs it at a fixed `C:\bloxswaps\restart-emulator.ps1` on every host, so it lives as the `EMULATOR_RESTART_WRAPPER_PATH` constant in `bot.constants.ts`.

## ADB port mapping

Each instance owns a 32-port block starting at its **stable port**, `16384 + 32*index`. That is the only
value the DB stores (`bot.adb_port`) and the only one the bot service ever dials, so `index` is always
recoverable as `(adbPort - 16384) / 32`.

MuMu does not guarantee it binds that port. If the stable port is busy at boot it takes the next free one
in the block, so the host has to bridge `0.0.0.0:<stable> → 127.0.0.1:<live>` with a `netsh` portproxy.
`remap-adb.ps1` rebuilds those bridges every minute, at startup, and immediately after a restart.

Three things had to change for that to be reliable:

- **The live port is searched inside the instance's own block**, derived from its index. The previous
  fixed `16000-17000` window silently skipped every index ≥ 20 — host `205.209.114.74` runs 22 instances,
  so indexes 20–22 had no self-heal at all. It also risked matching MuMu's shared `7555` listener.
- **Stale proxies are swept first.** A portproxy left behind by a stopped instance still holds the stable
  port, so MuMu picks the next one up on the next boot — which is exactly how an instance ends up
  permanently drifted, and why one host had a `16544 → 16546` bridge (two generations of the same drift).
  `mumu-restart-task.ps1` also drops the instance's proxy between shutdown and launch so it can reclaim
  its own port.
- **The firewall range is derived** from `MAX_INSTANCE_INDEX` rather than hand-typed. The old hand-made
  rules stopped at 17000 on one host and 16800 on another, both below what their indexes needed.

Raising `MAX_INSTANCE_INDEX` in `mumu-common.ps1` requires re-running `setup-host.ps1` to widen the
firewall rule; `make-emulators.ps1` warns when a clone lands above it.

## Creating emulators

`make-emulators.ps1` clones the template in two phases, because the two values MuMu randomises per clone
are settable at opposite times — the fingerprint only persists while the VM is **off**, and `android_id`
only exists once it has **booted**.

```powershell
.\make-emulators.ps1 -Count 3 -Names 971,972,973   # while the new instances are off
# boot them in the MuMu GUI, then:
.\make-emulators.ps1 -Finalize -AndroidId <host android_id>
```

It prints each clone's stable port — that is the `adb_port` to insert in the DB. CPU, RAM, root,
resolution and GPU mode are inherited from the template; only the fingerprint is re-applied.

## Deleting an emulator

`-Action Delete` rides the same queue as a provision on purpose: MuMu fills the lowest free index, so
an index freed mid-clone is one the running job already believes it owns. Two things stand between
a request and a wiped instance:

- **The Template is refused** by `provision-emulator.ps1` before the job is even queued.
- **The name is re-checked** by the task against the live instance list. The console sends the name
  the operator typed, so an inventory that went stale — an index that is now a different emulator —
  deletes nothing.

It shuts a running guest down first (MuMu deletes the disk out from under it otherwise), verifies the
index is gone by re-reading the instance list, and drops the instance's portproxy so the next clone
to land on that index can claim its own stable port. Once the host has queued the job, every bot row
pointing into the instance's adb block (`16384 + 32*index` .. `+31`) is unwired — `adbPort` set to
null, the bot itself left on the roster, because deleting an emulator is not decommissioning a bot.
A request refused before it is queued never touches a bot row.

## Host metrics

`host-metrics.ps1` prints one compact JSON object and is safe to run over SSH. It never calls
MuMuManager, which reports every instance as stopped outside the interactive session — instance state
comes from CIM and the TCP table instead.

`servedBy` says who actually answers on the stable port, and `adbOk` is just `instance` or `proxy`:

| `servedBy` | meaning |
|---|---|
| `instance` | MuMu holds the stable port on `0.0.0.0` — no bridge needed. |
| `proxy` | A portproxy maps the stable port to the live port MuMu really bound. |
| `proxy-dangling` | A portproxy entry exists but nothing is listening behind it. **Bot is dark.** |
| `none` | Nothing serves the stable port — loopback-only bind with no bridge, or still booting. |

Do **not** infer reachability from a TCP connect: a portproxy completes the handshake and only then
discovers its backend is gone, so a dangling bridge probes as healthy. `proxy-dangling` is a real state —
a `netsh` entry can sit in the config without ever being bound, if the instance already held the port
when IP Helper tried to claim it. The next remap pass clears it.

## ADB-remote check

The toggle is **not** a `MuMuManager setting` — it lives in the instance's
`configs\customer_config.json` at `adb_debug_setting.choose`. Anything other than a `...remote_connect`
value means remote adb is off.

## AWS notes (when the bot service moves off the host)

The SSH mechanism still works from AWS — the network path already exists (adb egresses to these hosts
from the AWS NAT IP today). What changes:

- **Key delivery:** no hand-provisioned disk. Store the private key in Secrets Manager and give the ECS
  task role `secretsmanager:GetSecretValue` on it; the app fetches it on boot and writes a `0600` temp
  file, then points `EMULATOR_SSH_KEY_PATH` at that. Keeps the key out of the task definition / console.
- **Firewall:** allow TCP 22 from the Fargate egress (NAT) IP on each host — same as the adb port range.
- **known_hosts:** `StrictHostKeyChecking=accept-new` TOFU-accepts on every ephemeral task start (no real
  pinning). Bake the hosts' host keys into the image/config instead.
- **Image:** add `openssh-client` to the bot Dockerfile (Linux containers have no `ssh` by default). The
  `EMULATOR_RESTART_WRAPPER` stays a `C:\…` path — it's on the remote Windows host.

### Cleaner end-state: SSM Run Command (drops the SSH key)

Register the hosts as SSM hybrid-managed instances, then call `ssm:SendCommand` (via the task IAM role)
to run `restart-emulator.ps1` — no long-lived key, no inbound port 22, every restart audited in
CloudTrail. Swapping to it is a one-method change in `AdbService` (`executeSshCommand` → SSM SDK call).
