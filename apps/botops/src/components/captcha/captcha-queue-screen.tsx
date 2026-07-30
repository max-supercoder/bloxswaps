import { BOT_CAPTCHA_KEY_PREFIX } from "@botops/src/constants/read-model";
// /ssr entry: the default icon build reads IconContext, which a server render cannot
import { FlaskIcon } from "@phosphor-icons/react/ssr";

export function CaptchaQueueScreen() {
  return (
    <div className="flex gap-2.5 rounded-md border border-[color-mix(in_oklab,var(--warning)_45%,var(--border))] border-dashed bg-[color-mix(in_oklab,var(--warning)_7%,var(--overlay))] px-[13px] py-[11px]">
      <FlaskIcon className="mt-px flex-none text-warning" size={16} />
      <div>
        <div className="font-bold text-[12px]">
          Nothing can tell us a bot is captcha-gated
        </div>
        <p className="mt-1 max-w-[82ch] text-[11.5px] text-muted text-pretty leading-[1.55]">
          The bot service has no captcha concept, so{" "}
          <span className="font-mono">{`${BOT_CAPTCHA_KEY_PREFIX}<botId>`}</span>{" "}
          is never written. The queue used to infer a challenge from an open
          socket, no game session and healthy adb. A bot now reports the first
          two, but nothing probes adb, and an app stuck at the menu is a
          crash-loop as often as it is a challenge — so this queue would send
          you to the wrong host as often as the right one. When the bot writes
          the key on a challenge and deletes it when the session resumes, this
          queue fills itself. Until then a gated bot sits under Not in game on
          the fleet screen, and you open its host from there.
        </p>
      </div>
    </div>
  );
}
