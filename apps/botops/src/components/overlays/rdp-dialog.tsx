"use client";

import { RDP_DEFAULT_USERNAME, RDP_PORT } from "@botops/src/constants/rdp";
import { useOperator } from "@botops/src/hooks/operator/useOperatorQuery";
import {
  ADMIN_ONLY_TOOLTIP,
  adminOnlyToastBody,
  isAdmin,
} from "@botops/src/lib/access";
import { copyText } from "@botops/src/lib/clipboard";
import { downloadRdpFile, launchRdp } from "@botops/src/lib/rdp";
import type { RdpDialog as RdpSession } from "@botops/src/stores/overlays";
import { useOverlaysStore } from "@botops/src/stores/overlays";
import {
  Button,
  cn,
  Input,
  Label,
  Modal,
  TextField,
  Tooltip,
} from "@heroui/react";
import { DownloadSimpleIcon, MonitorArrowUpIcon } from "@phosphor-icons/react";

const FIELD_LABEL =
  "text-[10px] font-semibold uppercase tracking-[0.06em] text-muted";

export function RdpDialog({ session }: { session: RdpSession }) {
  const { data: operator } = useOperator();
  const setRdpUsername = useOverlaysStore((state) => state.setRdpUsername);
  const closeOverlays = useOverlaysStore((state) => state.closeOverlays);
  const pushToast = useOverlaysStore((state) => state.pushToast);

  const { host, bot } = session;
  const username = session.username || RDP_DEFAULT_USERNAME;
  const address = `${host.ip}:${RDP_PORT}`;
  const command = `mstsc /v:${address} /u:${username}`;
  const botNote = bot
    ? ` · ${bot.name}${bot.adbPort === null ? "" : ` on adb ${bot.adbPort}`}`
    : "";
  const gated = !isAdmin(operator?.role ?? "none");

  const copyCommand = async () => {
    try {
      await copyText(command);
      pushToast({
        tone: "success",
        title: "Copied the mstsc command",
        body: command,
      });
    } catch (error) {
      pushToast({
        tone: "warning",
        title: error instanceof Error ? error.message : "Nothing was copied",
        body: command,
        selectable: true,
      });
    }
  };

  const download = () => {
    downloadRdpFile(host, username);
    pushToast({
      tone: "success",
      title: `Downloaded ${host.label.toLowerCase()}.rdp`,
      body: "The password is never written to the file — Remote Desktop prompts for it",
    });
  };

  const connect = () => {
    if (gated) {
      pushToast({
        tone: "warning",
        title: ADMIN_ONLY_TOOLTIP,
        body: adminOnlyToastBody("Opening a host session"),
      });
      return;
    }

    closeOverlays();
    launchRdp(host, username, () => {
      downloadRdpFile(host, username);
      pushToast({
        tone: "info",
        title: "Remote Desktop did not open?",
        body: `We have downloaded the .rdp file — open it to connect. Windows only claims rdp: links once a Remote Desktop client app is installed.`,
      });
    });
    pushToast({
      tone: "success",
      title: `Handing ${host.label} to Remote Desktop`,
      body: `${address} as ${username} — Remote Desktop takes the password`,
    });
  };

  const connectButton = (
    <Button
      aria-disabled={gated}
      className={cn(gated && "opacity-50")}
      onPress={connect}
      size="sm"
      variant="primary"
    >
      <MonitorArrowUpIcon size={14} />
      Connect
    </Button>
  );

  return (
    <Modal.Backdrop isOpen onOpenChange={closeOverlays} variant="blur">
      <Modal.Container
        className="w-full max-w-[430px] data-[entering=true]:animate-none"
        placement="center"
      >
        <Modal.Dialog className="animate-bo-pop rounded-lg border border-border">
          <Modal.CloseTrigger />

          <Modal.Header className="flex-row items-center gap-2.5">
            <MonitorArrowUpIcon className="flex-none text-accent" size={17} />
            <div className="min-w-0">
              <Modal.Heading className="text-[13.5px] font-bold">
                RDP into {host.label}
              </Modal.Heading>
              <p className="mt-0.5 font-mono text-[11px] text-muted">
                {address}
                {botNote}
              </p>
            </div>
          </Modal.Header>

          <Modal.Body className="flex flex-col gap-[11px]">
            <p className="text-[11.5px] leading-[1.5] text-muted">
              Connect hands the address to your OS Remote Desktop handler over{" "}
              <span className="font-mono">rdp://</span>. Nothing is stored or
              sent anywhere — Remote Desktop prompts you for the password.
            </p>

            <TextField
              className="w-full"
              onChange={setRdpUsername}
              value={session.username}
            >
              <Label className={FIELD_LABEL}>Username</Label>
              <Input placeholder={RDP_DEFAULT_USERNAME} />
            </TextField>

            <div className="flex flex-col gap-1">
              <span className={FIELD_LABEL}>Manual fallback</span>
              <div className="break-all rounded-md border border-border bg-surface px-[11px] py-2.5 font-mono text-[10.5px] text-muted">
                {command}
              </div>
            </div>
          </Modal.Body>

          <Modal.Footer className="flex-row justify-end gap-2">
            <Button onPress={copyCommand} size="sm" variant="secondary">
              Copy mstsc
            </Button>
            <Button onPress={download} size="sm" variant="secondary">
              <DownloadSimpleIcon size={14} />
              .rdp file
            </Button>
            {gated ? (
              <Tooltip delay={0}>
                {connectButton}
                <Tooltip.Content>{ADMIN_ONLY_TOOLTIP}</Tooltip.Content>
              </Tooltip>
            ) : (
              connectButton
            )}
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
