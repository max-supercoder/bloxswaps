import { Button, Card } from "@heroui/react";
import { Link } from "@web/src/i18n/navigation";
import { motion } from "framer-motion";
import { ArrowRightIcon } from "@phosphor-icons/react";
import Image from "next/image";

export const CTASection = () => {
  return (
    <section className="container mx-auto px-4 py-8 sm:py-12 md:py-16 lg:py-24 max-w-6xl relative">
      <Link prefetch href="/trade">
        <Card className="p-6 sm:p-8 md:p-12 bg-gradient-to-r from-[#EA384D] to-[#D31027] border-none overflow-hidden">
          <div className="grid md:grid-cols-2 gap-6 sm:gap-8 items-center">
            <div className="text-left relative z-10">
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-white mb-4 drop-shadow-[0_2px_2px_rgba(0,0,0,0.8)]">
                Ready to Start Trading?
              </h2>
              <p className="text-sm sm:text-base text-white/80 mb-6 sm:mb-8 drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)]">
                Join thousands of traders and start trading your MM2 items instantly. Get the best
                deals and rarest items today!
              </p>

              <Button
                className="bg-white text-[#EA384D] font-bold hover:bg-white/90 w-full sm:w-auto"
                endContent={<ArrowRightIcon className="w-4 h-4" />}
                size="lg"
              >
                Start Trading Now
              </Button>
            </div>
            <div className="flex items-center justify-center min-h-full">
              <motion.div
                className="w-full h-full "
                initial={{ opacity: 0 }}
                transition={{
                  duration: 0.8,
                  ease: "easeOut",
                }}
                whileInView={{ opacity: 1 }}
              >
                <Image
                  priority
                  alt="BloxSwaps Mascot"
                  className="object-cover absolute bottom-0 right-0 min-h-full"
                  height={400}
                  src="/images/bloxswaps-mascot.png"
                  width={400}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#D31027] to-transparent opacity-30" />
              </motion.div>
            </div>
          </div>
        </Card>
      </Link>
    </section>
  );
};
