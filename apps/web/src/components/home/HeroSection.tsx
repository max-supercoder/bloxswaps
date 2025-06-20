import { Button, Chip } from '@heroui/react';
import { Link } from '@web/src/i18n/navigation';
import { motion } from 'framer-motion';
import Image from 'next/image';
import batWingImage from 'public/images/batwing.png';
import darkbringerImage from 'public/images/darkbringer.png';
import vampiresAxe from 'public/images/vampiresAxe.png';
import vampireGun from 'public/images/vampiresGun.png';

const FLOATING_ITEMS = [
  {
    image: batWingImage,
    alt: 'Batwing',
    position: 'top-1/4 right-[60%]',
    initial: { y: 0, rotate: 45, scale: 1 },
    animate: {
      y: [-10, 10],
      rotate: [40, 50],
      scale: [1, 1.05, 1],
    },
    transition: {
      y: { duration: 4, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' },
      rotate: { duration: 6, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' },
      scale: { duration: 8, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' },
    },
  },
  {
    image: darkbringerImage,
    alt: 'Darkbringer',
    position: 'top-[45%] right-[12%]',
    initial: { y: 0, rotate: -130, scaleX: -1 },
    animate: {
      y: [10, -10],
      rotate: [35, 25],
      scale: [1, 1.05, 1],
    },
    transition: {
      y: { duration: 4.5, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' },
      rotate: { duration: 7, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' },
      scale: { duration: 9, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' },
    },
  },
  {
    image: vampiresAxe,
    alt: 'Vampires Axe',
    position: 'top-1/4 right-1/4 translate-x-16',
    initial: { y: 0, rotate: -40, scaleX: -1 },
    animate: {
      y: [-10, 10],
      rotate: [0, -15],
      scale: [1, 1.05, 1],
    },
    transition: {
      y: { duration: 5, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' },
      rotate: { duration: 8, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' },
      scale: { duration: 10, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' },
    },
  },
  {
    image: vampireGun,
    alt: 'Vampire Gun',
    position: 'top-1/2 right-[50%]',
    initial: { y: 0, rotate: 40, scale: 1 },
    animate: {
      y: [-10, 10],
      rotate: [-40, -60],
      scale: [1, 1.05, 1],
    },
    transition: {
      y: { duration: 4.8, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' },
      rotate: { duration: 7.5, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' },
      scale: { duration: 9.5, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' },
    },
  },
];

export const HeroSection = () => {
  return (
    <section className="container flex items-center justify-center mx-auto min-h-[100dvh] lg:min-h-max px-16 md:px-36 py-8 sm:py-12 md:py-16 lg:pt-24 lg:pb-0">
      <div className="flex lg:min-h-max justify-center lg:grid lg:grid-cols-2 gap-6 md:gap-8 items-center h-full max-h-[650px]">
        <motion.div
          animate={{ opacity: 1, x: 0 }}
          className="space-y-4 sm:space-y-6"
          initial={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.5 }}
        >
          <Chip className="bg-[linear-gradient(95deg,_rgba(234,_56,_77,_0.15)_0.03%,_rgba(211,_16,_39,_0.15)_99.97%)] text-[#EA384D] hover:bg-[#EA384D]/20 transition-colors py-2 px-4">
            Premium Trading Platform
          </Chip>
          <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold text-white">
            Unleash Your
            <span className="block bg-[linear-gradient(to_right,_#EA384D,_#D31027)] bg-clip-text text-transparent py-2">
              Trading Power
            </span>
          </h1>
          <p className="text-base sm:text-lg text-zinc-400 max-w-[600px]">
            Join the elite trading community. Experience lightning-fast trades, unmatched security,
            and the most extensive inventory of premium Murder Mystery 2 items.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
            <Link prefetch href="/trade">
              <Button className="bg-btn-grad hover:opacity-90 rounded-md text-white" size="lg">
                Start Trading
              </Button>
            </Link>
            <Link href="/faq" prefetch={false}>
              <Button
                className="border-[#EA384D]/20 hover:bg-[#EA384D]/10 rounded-md"
                size="lg"
                variant="bordered"
              >
                Learn More
              </Button>
            </Link>
          </div>
        </motion.div>

        <motion.div
          animate={{ opacity: 1, scale: 1 }}
          className="relative hidden lg:block h-0 lg:h-[700px]"
          initial={{ opacity: 0, scale: 0.9 }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
        >
          <div className="absolute inset-0 bg-[linear-gradient(270deg,_#EA384D_0%,_rgba(9,_11,_18,_0.00)_67%)] opacity-20 blur-3xl rounded-full" />

          {FLOATING_ITEMS.map((item, _index) => (
            <motion.div
              key={item.alt}
              animate={item.animate}
              className={`absolute ${item.position}`}
              initial={item.initial}
              transition={item.transition}
            >
              <div className="relative">
                <div className="absolute inset-0 bg-[#EA384D]/10 blur-xl rounded-full animate-pulse" />
                <Image
                  alt={item.alt}
                  className="w-48 h-48 object-contain relative z-10 drop-shadow-[0_0_15px_rgba(234,173,56,0.46)]"
                  quality={100}
                  src={item.image}
                />
              </div>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
};
