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
    title: "Bloxswaps - Privacy Policy",
    description:
      "See how we protect and use your data when using our MM2 trading bot. Your privacy and security are our priority. Read our full policy here.",
    alternates: {
      canonical: generateCanonicalUrl(
        "/privacy-policy",
        locale,
        routing.defaultLocale,
      ),
      languages: generateHreflangAlternates(
        "/privacy-policy",
        routing.locales,
        routing.defaultLocale,
      ),
    },
  });
};

export default function PrivacyPolicyPage() {
  return (
    <main
      dir="ltr"
      className="bg-primary min-h-screen pb-16 px-0 md:px-4 lg:px-8 relative"
    >
      {/* Background elements */}
      <div className="absolute inset-0 bg-custom-radial opacity-50 z-0" />
      <div className="absolute bottom-0 left-0 right-0 h-1/2 bg-linear-to-t from-primary to-transparent z-0" />
      <div className="absolute top-0 left-0 w-full h-full bg-[url('/images/shadowed-bg.png')] bg-cover opacity-40" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] h-[90%] rounded-full bg-linear-to-r from-accent/5 via-transparent to-accent/5 blur-3xl" />

      {/* Content container */}
      <section className="relative z-10 container mx-auto px-4 py-12 sm:py-16 md:py-20 max-w-4xl">
        <div className="text-center mb-10">
          <h1 className="h1 text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-white mb-4 tracking-tight">
            Privacy Policy
          </h1>
          <p className="text-base sm:text-lg text-zinc-400 max-w-2xl mx-auto">
            Effective Date: 1st May 2025
          </p>
        </div>

        <div className="bg-dark-blue-two rounded-xl border border-accent/10 p-6 sm:p-8 md:p-10 backdrop-blur-sm text-white/90 shadow-lg">
          <p className="mb-6 text-zinc-300">
            At Bloxswaps, your privacy is important to us. This Privacy Policy
            outlines how we collect, use, and protect your information.
          </p>

          <div className="space-y-8">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-white mb-4 flex items-center">
                <span className="bg-[linear-gradient(to_right,#EA384D,#D31027)] bg-clip-text text-transparent">
                  1. What We Collect
                </span>
              </h2>
              <p className="mb-3 text-zinc-300">
                We may collect the following information:
              </p>
              <ul className="list-disc pl-8 mb-4 text-zinc-300 space-y-1">
                <li>Your Roblox username</li>
                <li>Your IP address</li>
                <li>Usage data (pages visited, actions taken, etc.)</li>
                <li>Cookies to enhance your experience</li>
              </ul>

              <p className="mb-3 text-zinc-300">We do not collect:</p>
              <ul className="list-disc pl-8 mb-4 text-zinc-300 space-y-1">
                <li>Your Roblox password</li>
                <li>Sensitive personal or financial information</li>
              </ul>
            </div>

            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-white mb-4 flex items-center">
                <span className="bg-[linear-gradient(to_right,#EA384D,#D31027)] bg-clip-text text-transparent">
                  2. How We Use Your Information
                </span>
              </h2>
              <p className="mb-3 text-zinc-300">We use your data to:</p>
              <ul className="list-disc pl-8 mb-4 text-zinc-300 space-y-1">
                <li>Operate and improve the platform</li>
                <li>Prevent abuse and maintain security</li>
                <li>Track and verify trades</li>
              </ul>

              <p className="text-zinc-300">
                We do not sell or share your personal data with third parties.
              </p>
            </div>

            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-white mb-4 flex items-center">
                <span className="bg-[linear-gradient(to_right,#EA384D,#D31027)] bg-clip-text text-transparent">
                  3. Cookies
                </span>
              </h2>
              <p className="mb-3 text-zinc-300">
                Bloxswaps may use cookies to:
              </p>
              <ul className="list-disc pl-8 mb-4 text-zinc-300 space-y-1">
                <li>Store session information</li>
                <li>Track site usage for improvements</li>
              </ul>

              <p className="text-zinc-300">
                You may disable cookies in your browser, but some features may
                not work properly.
              </p>
            </div>

            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-white mb-4 flex items-center">
                <span className="bg-[linear-gradient(to_right,#EA384D,#D31027)] bg-clip-text text-transparent">
                  4. Data Protection
                </span>
              </h2>
              <p className="text-zinc-300">
                We take reasonable steps to protect your data using
                industry-standard security practices. However, no method of
                transmission over the internet is 100% secure.
              </p>
            </div>

            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-white mb-4 flex items-center">
                <span className="bg-[linear-gradient(to_right,#EA384D,#D31027)] bg-clip-text text-transparent">
                  5. Third-Party Links
                </span>
              </h2>
              <p className="text-zinc-300">
                Our service may contain links to external sites. We are not
                responsible for the content or privacy practices of those sites.
              </p>
            </div>

            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-white mb-4 flex items-center">
                <span className="bg-[linear-gradient(to_right,#EA384D,#D31027)] bg-clip-text text-transparent">
                  6. Children's Privacy
                </span>
              </h2>
              <p className="text-zinc-300">
                We do not knowingly collect information from children under 13.
                If we become aware of such collection, we will delete it.
              </p>
            </div>

            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-white mb-4 flex items-center">
                <span className="bg-[linear-gradient(to_right,#EA384D,#D31027)]g-clip-text text-transparent">
                  7. Changes to This Policy
                </span>
              </h2>
              <p className="text-zinc-300">
                We may update this policy periodically. Continued use of the
                service implies acceptance of the updated policy.
              </p>
            </div>

            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-white mb-4 flex items-center">
                <span className="bg-[linear-gradient(to_right,#EA384D,#D31027)] bg-clip-text text-transparent">
                  8. Contact Us
                </span>
              </h2>
              <p className="text-zinc-300">
                For questions about this policy, email us at:{" "}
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
