import type { Bot, BotCookie } from "@bloxswaps/database";
import { CAPTCHA_SOLVE_POLL_INTERVAL_MS } from "@botops/src/constants/captcha";
import { captcha } from "@botops/src/lib/api/captcha";
import { ApiError } from "@botops/src/lib/api/instance";
import { useOverlaysStore } from "@botops/src/stores/overlays";
import type { CaptchaSolve } from "@botops/src/types/captcha-solve";
import { skipToken, useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";

const captchaKeys = {
  all: ["captcha-solve"] as const,
  job: (
    botId: Bot["id"],
    cookieId: BotCookie["id"],
    jobId: CaptchaSolve["jobId"] | null,
  ) => [...captchaKeys.all, botId, cookieId, jobId] as const,
};

// The console keeps its own record of a job for as long as it can be polled, so a 404 is the job
// going out of reach for good — every other failure is a blip another poll can get past.
const isGone = (error: Error | null) =>
  error instanceof ApiError && error.status === 404;

/**
 * Nothing on our side runs a solve. Each poll is what asks NegTVN where the job got to and, once it
 * clears, what makes the confirming join probe — so closing the tab leaves the job unadvanced,
 * which is the whole point of this being an operator action rather than a sweep.
 */
export const useCaptchaSolve = (
  botId: Bot["id"],
  cookieId: BotCookie["id"],
) => {
  const [jobId, setJobId] = useState<CaptchaSolve["jobId"] | null>(null);
  const pushToast = useOverlaysStore((state) => state.pushToast);

  const start = useMutation({
    mutationFn: () => captcha.start(botId, cookieId),
    onSuccess: (handle) => setJobId(handle.jobId),
    onError: (error) =>
      pushToast({
        tone: "danger",
        title: "No solve was started",
        body: error.message,
      }),
  });

  const job = useQuery({
    queryKey: captchaKeys.job(botId, cookieId, jobId),
    queryFn:
      jobId === null ? skipToken : () => captcha.poll(botId, cookieId, jobId),
    // A settled job never changes again, and neither does one the console has lost the record of.
    // Any other failed poll keeps its interval on purpose — the solve is paid for and running at
    // NegTVN, and only another poll can bring back its outcome.
    refetchInterval: ({ state }) =>
      (state.data && state.data.state !== "running") || isGone(state.error)
        ? false
        : CAPTCHA_SOLVE_POLL_INTERVAL_MS,
  });

  return { start, job, gone: isGone(job.error) };
};
