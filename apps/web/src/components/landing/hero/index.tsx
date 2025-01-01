// import Typewriter, { TypewriterClass } from 'typewriter-effect';
import { motion } from 'framer-motion';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
// import Trustpilot from '@web/components/Header/Trustpilot';
import { useEffect, useState } from 'react';

const Hero = () => {
  const [mounted, setMounted] = useState(false);
  const t = useTranslations();
  // const [typewriterState, setTypewriterState] = useState<TypewriterClass>();

  const path = '/store/murder-mystery-2';
  // let description = t('PAGES.HOME.DESC');

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <section className="mt-2 max-w-[1400px] px-0 md:px-4 mx-auto font-rubik overflow-hidden">
      <div className="absolute h-[100vh] w-full flex justify-center overflow-hidden top-0 left-0 -z-0">
        <div
          className="flex justify-center min-w-[120dvw] h-[94dvh] rounded-b-[700px] relative"
          style={{
            maskImage: 'radial-gradient(closest-side, #1d162c4f, #1d162c75, transparent)',
            WebkitMaskImage: 'radial-gradient(closest-side, #1d162c4f, #1d162c75, transparent)',
          }}
        >
          <Image
            priority
            unoptimized
            alt="bg-hero"
            className="object-cover h-[98%] w-[100dvw] z-0"
            height={100}
            src="/images/bloxswaps-bg.png"
            width={100}
          />
        </div>
      </div>

      <div className="relative w-full flex justify-between items-center">
        <div className="px-4 w-full min-h-[552px] md:min-h-[654px] flex justify-center max-md:items-center flex-col">
          <div className="cursor-pointer w-fit px-5 py-1.5 bg-[#f53232] bg-opacity-[0.2] border-1 border-red-600 rounded-xl flex justify-center items-center">
            <motion.div
              className="flex gap-1.5"
              // initial={{ scale: 0.75, opacity: 0.2 }}
              // animate={{ scale: 1, opacity: 1 }}
            >
              <p className="text-center text-primary-accent text-base font-bold leading-normal font-sans">
                Roblox trade place
              </p>
            </motion.div>
          </div>
          <div className="mt-6 max-md:text-center flex justify-between space-x-5">
            <motion.div
              // initial={{ scale: 0.75, opacity: 0.2 }}
              // animate={{ scale: 1, opacity: 1, transition: { duration: 0.1 } }}
              className="w-full space-y-1"
            >
              <div className="z-50">
                <div className="text-brand-primary text-4xl min-[912px]:text-5xl lg:text-6xl font-semibold">
                  BLOXSWAPS - Trade Instantly, Anytime
                </div>
              </div>
            </motion.div>
          </div>
          <motion.div
            // initial={{ scale: 0.75, opacity: 0.2 }}
            // animate={{ scale: 1, opacity: 1, transition: { duration: 0.15 } }}
            className="max-w-[600px] text-white/80 text-lg min-[912px]:text-xl font-medium mt-4 max-md:text-center font-sans z-50"
          >
            At BLOXSWAPS, we make trading fast, easy, and secure. Swap your on-site inventory with
            our extensive stock instantly, hassle-free. Whether you&apos;re looking to upgrade,
            exchange, or cash out, our platform offers seamless trades to ensure you get what you
            want, when you want it. Start trading today!
          </motion.div>
        </div>
        <div className="w-full hidden min-[1180px]:block">
          <Image
            alt="RoboticCharacter"
            className="select-none"
            draggable={false}
            height={644}
            src="/images/bloxswaps-mascot.png"
            width={640}
          />
        </div>
      </div>
    </section>
  );
};

export default Hero;
