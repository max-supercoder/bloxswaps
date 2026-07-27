import { BOT_CAPTCHA_KEY_PREFIX } from "@botops/src/constants/read-model";
// The screen has no state left to hold, so it stays a Server Component — and the default icon build
// reads IconContext, which a server render cannot. This is the same package's server entry.
import { FlaskIcon } from "@phosphor-icons/react/ssr";

// This screen used to list the bots it inferred a challenge on, from socket up + no game session +
// adb fine. Two of those three have no producer: the presence poll alerts on its result and throws
// it away, and no adb health flag is recorded anywhere. One signal out of three cannot tell a
// captcha from a crash-looped app, and a queue that guesses sends an operator to the wrong host —
// so the screen holds the explanation and lists nothing until the bot writes the flag itself.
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
          socket, no game session and healthy adb — the last two are not
          published either, and one signal out of three cannot tell a challenge
          from a crash-looped app. When the bot writes the key on a challenge
          and deletes it when the session resumes, this queue fills itself.
          Until then a gated bot sits under No data on the fleet screen, with an
          open socket and nothing else to go on, and you open its host from
          there.
        </p>
      </div>
    </div>
  );
}
