import { routing } from "@web/src/i18n/routing";
import generateSEO, {
  generateCanonicalUrl,
  generateHreflangAlternates,
} from "@web/src/utils/seo";
import type { Locale } from "next-intl";

export const generateMetadata = async ({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) => {
  const { locale } = await params;
  return generateSEO({
    title: "Bloxswaps - Terms of Service",
    description:
      "Review our terms of service before using the MM2 bot. Understand your rights, responsibilities, and how we handle disputes or misuse.",
    alternates: {
      canonical: generateCanonicalUrl(
        "/terms-of-service",
        locale,
        routing.defaultLocale,
      ),
      languages: generateHreflangAlternates(
        "/terms-of-service",
        routing.locales,
        routing.defaultLocale,
      ),
    },
  });
};

// English only
export default function TermsOfServicePage() {
  return (
    <main
      dir="ltr"
      className="bg-primary min-h-screen pb-16 px-0 md:px-4 lg:px-8 relative"
    >
      {/* Background elements */}
      <div className="absolute inset-0 bg-custom-radial opacity-50 z-0" />
      <div className="absolute bottom-0 left-0 right-0 h-1/2 bg-gradient-to-t from-primary to-transparent z-0" />
      <div className="absolute top-0 left-0 w-full h-full bg-[url('/images/shadowed-bg.png')] bg-cover opacity-40" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] h-[90%] rounded-full bg-gradient-to-r from-accent/5 via-transparent to-accent/5 blur-3xl" />

      {/* Content container */}
      <section className="relative z-10 container mx-auto px-4 py-12 sm:py-16 md:py-20 max-w-4xl">
        <div className="text-center mb-10">
          <h1 className="h1 text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-white mb-4 tracking-tight">
            Terms of Service
          </h1>
          <p className="text-base sm:text-lg text-zinc-400 max-w-2xl mx-auto">
            Effective Date: 1st May 2025
          </p>
        </div>

        <div className="bg-dark-blue-two rounded-xl border border-accent/10 p-6 sm:p-8 md:p-10 backdrop-blur-sm text-white/90 shadow-lg">
          <p className="mb-6 text-zinc-300">
            Welcome to Bloxswaps. By accessing or using our website, you agree
            to comply with and be bound by the following Terms of Service. If
            you do not agree, please do not use the site.
          </p>

          <div className="space-y-8">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-white mb-4 flex items-center">
                <span className="bg-[linear-gradient(to_right,_#EA384D,_#D31027)] bg-clip-text text-transparent">
                  1. Overview
                </span>
              </h2>
              <p className="text-zinc-300">
                Bloxswaps is an independent automated trading platform designed
                for players of the Roblox game Murder Mystery 2 (MM2). Our
                service facilitates item trading in a structured, user-friendly
                environment.
              </p>
              <p className="mt-3 text-zinc-300 font-semibold">
                Important: Bloxswaps is not affiliated with, endorsed by, or
                operated by Roblox Corporation, Murder Mystery 2, or any
                associated developers.
              </p>
            </div>

            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-white mb-4 flex items-center">
                <span className="bg-[linear-gradient(to_right,_#EA384D,_#D31027)] bg-clip-text text-transparent">
                  2. Eligibility
                </span>
              </h2>
              <p className="text-zinc-300">
                Murder Mystery 2 requires you to be 13+ unless you have a
                parent's permission. The same applies to Bloxswaps. If you are
                under 18, you must have permission from a parent or guardian.
              </p>
            </div>

            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-white mb-4 flex items-center">
                <span className="bg-[linear-gradient(to_right,_#EA384D,_#D31027)] bg-clip-text text-transparent">
                  3. Account and Use
                </span>
              </h2>
              <p className="mb-3 text-zinc-300">
                You are responsible for your Roblox account and any activity
                conducted via Bloxswaps. You recognise that Bloxswaps DOES not
                access your Roblox account, and the safety of your account is
                your responsibility.
              </p>

              <p className="mb-3 text-zinc-300">You agree not to:</p>
              <ul className="list-disc pl-8 mb-4 text-zinc-300 space-y-1">
                <li>
                  Attempt to exploit, hack, or reverse-engineer the platform.
                </li>
                <li>
                  Use automated tools (bots/scripts) that disrupt the service.
                </li>
                <li>
                  Engage in scamming, deceptive behavior, or abuse of other
                  users.
                </li>
              </ul>
            </div>

            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-white mb-4 flex items-center">
                <span className="bg-[linear-gradient(to_right,_#EA384D,_#D31027)] bg-clip-text text-transparent">
                  4. Trading Disclaimer
                </span>
              </h2>
              <p className="mb-3 text-zinc-300">
                Bloxswaps facilitates trades using in-game mechanics but cannot
                guarantee the availability, value, or permanence of in-game
                items.
              </p>

              <ul className="list-disc pl-8 mb-4 text-zinc-300 space-y-1">
                <li>All trades are final once processed.</li>
                <li>
                  We are not responsible for in-game changes or bans related to
                  Roblox or MM2's policies.
                </li>
              </ul>
            </div>

            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-white mb-4 flex items-center">
                <span className="bg-[linear-gradient(to_right,_#EA384D,_#D31027)] bg-clip-text text-transparent">
                  5. No Affiliation
                </span>
              </h2>
              <p className="mb-3 text-zinc-300">
                Bloxswaps is an independent service. We are not associated with:
              </p>
              <ul className="list-disc pl-8 mb-4 text-zinc-300 space-y-1">
                <li>Roblox Corporation</li>
                <li>Murder Mystery 2</li>
                <li>Any developers or studios connected to these entities</li>
              </ul>
            </div>

            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-white mb-4 flex items-center">
                <span className="bg-[linear-gradient(to_right,_#EA384D,_#D31027)] bg-clip-text text-transparent">
                  6. Modifications
                </span>
              </h2>
              <p className="text-zinc-300">
                We reserve the right to update or modify these Terms at any
                time. Continued use of the service indicates acceptance of the
                revised terms.
              </p>
            </div>

            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-white mb-4 flex items-center">
                <span className="bg-[linear-gradient(to_right,_#EA384D,_#D31027)] bg-clip-text text-transparent">
                  7. Limitation of Liability
                </span>
              </h2>
              <p className="mb-3 text-zinc-300">
                To the maximum extent permitted by law, Bloxswaps is not liable
                for:
              </p>
              <ul className="list-disc pl-8 mb-4 text-zinc-300 space-y-1">
                <li>Lost virtual items</li>
                <li>Account bans/suspensions</li>
                <li>Platform downtime or service errors</li>
              </ul>
            </div>

            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-white mb-4 flex items-center">
                <span className="bg-[linear-gradient(to_right,_#EA384D,_#D31027)] bg-clip-text text-transparent">
                  8. Contact
                </span>
              </h2>
              <p className="text-zinc-300">
                For questions or concerns, contact us at:{" "}
                <a
                  className="text-accent hover:text-accent/80 hover:underline transition-all"
                  href="mailto:Support@bloxswaps.com"
                >
                  Support@bloxswaps.com
                </a>
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
