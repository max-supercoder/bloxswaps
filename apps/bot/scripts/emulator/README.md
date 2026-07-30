# Emulator restart bridge

Lets the bot service power-cycle a wedged MuMu emulator over SSH when adb goes dead (which `adb reboot`
can't fix). All MuMu/host-specific knowledge lives here, host-side, so the bot service only ever passes
an `ip` + `adbPort`.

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
| `restart-emulator.ps1` | 0 (SSH) | Drops a request, triggers the task, relays the result. |
| `mumu-restart-task.ps1` | interactive | Resolves MuMuManager, checks adb-remote, power-cycles. |
| `setup-host.ps1` | interactive, elevated | Installs the two scripts to `C:\bloxswaps` + registers the task. |

`restart-emulator.ps1` prints one of: `OK`, `ADB_REMOTE_DISABLED`, `ERROR:<msg>`, `TIMEOUT_WAITING_FOR_TASK`.
The bot treats `ADB_REMOTE_DISABLED` as an alert-only case (v1) — a restart can't restore adb, so it
Discord-alerts a human instead of looping.

## Per-host setup (once)

1. Authorize the bot service's SSH public key for the host's Administrator user.
2. In the logged-on Administrator session, elevated:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\setup-host.ps1
   ```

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

## Index derivation

`mumu-restart-task.ps1` maps `adbPort → index` via the `MuMuAdbRemap` stable-port scheme
(`index = (adbPort - 16384) / 32`, rejecting any port off that grid) and reads the instance's settings
via `MuMuManager setting -v <index>`.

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
