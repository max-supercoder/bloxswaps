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
    title: "Bloxswaps - Refund Policy",
    description:
      "Read our refund policy for MM2 bot trades. Understand eligibility, conditions, and how to request a refund for eligible cases.",
    alternates: {
      canonical: generateCanonicalUrl(
        "/refund-policy",
        locale,
        routing.defaultLocale,
      ),
      languages: generateHreflangAlternates(
        "/refund-policy",
        routing.locales,
        routing.defaultLocale,
      ),
    },
  });
};

export default function RefundPolicyPage() {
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
            Refund Policy
          </h1>
        </div>

        <div className="bg-dark-blue-two rounded-xl border border-accent/10 p-6 sm:p-8 md:p-10 backdrop-blur-sm text-white/90 shadow-lg">
          <div className="mb-6">
            <p className="text-xl font-bold text-zinc-300 mb-4">
              No refunds or trade reversals will be granted.
            </p>

            <p className="text-zinc-300 mb-4">
              Bloxswaps is a trading platform which allows users to instantly
              buy and sell their favourite MM2 items. As soon as you complete a
              trade, your items are then listed on the site, making it possible
              for other users to trade for them.
            </p>

            <p className="text-zinc-300 mb-4">
              This makes it impossible for you to reverse your trade, as your
              items might have already been sold.
            </p>

            <div className="p-4 bg-accent/10 rounded-lg border border-accent/20 mt-8">
              <p className="text-zinc-300 font-semibold">
                Before completing a trade, please do your research and make sure
                you are satisfied!
              </p>
            </div>
          </div>

          <div className="mt-10 pt-8 border-t border-white/10">
            <h2 className="text-xl sm:text-2xl font-bold text-white mb-4 flex items-center">
              <span className="bg-[linear-gradient(to_right,#EA384D,#D31027)] bg-clip-text text-transparent">
                Contact Us
              </span>
            </h2>
            <p className="text-zinc-300">
              If you have any questions about our refund policy, please contact
              us at:{" "}
              <a
                className="text-accent hover:text-accent/80 hover:underline transition-all"
                href="mailto:Support@bloxswaps.com"
              >
                Support@bloxswaps.com
              </a>
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
