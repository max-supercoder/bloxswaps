'use client';

import { Button, Card, Chip } from '@nextui-org/react';
import FrequentlyQuestions from '@web/src/components/faq';
import Footer from '@web/src/components/Footer';
import { FeatureCard } from '@web/src/components/home/FeatureCard';
import { ProcessStep } from '@web/src/components/home/ProcessStep';
import { StatisticCard } from '@web/src/components/home/StatisticCard';
import { TestimonialCard } from '@web/src/components/home/TestimonialCard';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Gift,
  HeadphonesIcon,
  Package,
  Users,
  Users2,
} from 'lucide-react';
import Image from 'next/image';
import batWingImage from 'public/images/batwing.png';
import darkbringerImage from 'public/images/darkbringer.png';
import vampiresAxe from 'public/images/vampiresAxe.png';
import vampireGun from 'public/images/vampiresGun.png';

const Client = () => {
  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#EA384D]/20 via-[#0F121C] to-[#0F121C] relative -mt-16">
      <div className="relative z-10">
        {/* Hero Section */}
        <section className="container mx-auto lg:min-h-max px-36 py-8 sm:py-12 md:py-16 lg:pt-24 lg:pb-0">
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
                Join the elite trading community. Experience lightning-fast trades, unmatched
                security, and the most extensive inventory of premium Murder Mystery 2 items.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
                <Button
                  className="bg-[linear-gradient(to_right,_#c60808,_#D31027)] hover:opacity-90 rounded-md"
                  size="lg"
                >
                  Start Trading
                </Button>
                <Button
                  className="border-[#EA384D]/20 hover:bg-[#EA384D]/10 rounded-md"
                  size="lg"
                  variant="bordered"
                >
                  Learn More
                </Button>
              </div>
            </motion.div>

            <motion.div
              animate={{ opacity: 1, scale: 1 }}
              className="relative hidden lg:block h-0 lg:h-[700px]"
              initial={{ opacity: 0, scale: 0.9 }}
              transition={{ duration: 0.8, ease: 'easeOut' }}
            >
              <div className="absolute inset-0 bg-[linear-gradient(270deg,_#EA384D_0%,_rgba(9,_11,_18,_0.00)_67%)] opacity-20 blur-3xl rounded-full" />
              <motion.div
                animate={{
                  y: [-10, 10],
                  rotate: [40, 50],
                  scale: [1, 1.05, 1],
                }}
                className="absolute top-1/4 right-[60%]"
                initial={{ y: 0, rotate: 45, scale: 1 }}
                transition={{
                  y: {
                    duration: 4,
                    repeat: Infinity,
                    repeatType: 'reverse',
                    ease: 'easeInOut',
                  },
                  rotate: {
                    duration: 6,
                    repeat: Infinity,
                    repeatType: 'reverse',
                    ease: 'easeInOut',
                  },
                  scale: {
                    duration: 8,
                    repeat: Infinity,
                    repeatType: 'reverse',
                    ease: 'easeInOut',
                  },
                }}
              >
                <div className="relative">
                  <div className="absolute inset-0 bg-[#EA384D]/10 blur-xl rounded-full animate-pulse" />
                  <Image
                    alt="Batwing"
                    className="w-48 h-48 object-contain relative z-10 drop-shadow-[0_0_15px_rgba(234,173,56,0.46)]"
                    src={batWingImage}
                  />
                </div>
              </motion.div>
              <motion.div
                animate={{
                  y: [10, -10],
                  rotate: [35, 25],
                  scale: [1, 1.05, 1],
                }}
                className="absolute top-[45%] right-[12%]"
                initial={{ y: 0, rotate: -130, scaleX: -1 }}
                transition={{
                  y: {
                    duration: 4.5,
                    repeat: Infinity,
                    repeatType: 'reverse',
                    ease: 'easeInOut',
                  },
                  rotate: {
                    duration: 7,
                    repeat: Infinity,
                    repeatType: 'reverse',
                    ease: 'easeInOut',
                  },
                  scale: {
                    duration: 9,
                    repeat: Infinity,
                    repeatType: 'reverse',
                    ease: 'easeInOut',
                  },
                }}
              >
                <div className="relative">
                  <div className="absolute inset-0 bg-[#EA384D]/10 blur-xl rounded-full animate-pulse " />
                  <Image
                    alt="Darkbringer"
                    className="w-48 h-48 object-contain relative z-10 drop-shadow-[0_0_15px_rgba(234,173,56,0.46)]"
                    src={darkbringerImage}
                  />
                </div>
              </motion.div>
              <motion.div
                animate={{
                  y: [-10, 10],
                  rotate: [0, -15],
                  scale: [1, 1.05, 1],
                }}
                className="absolute top-1/4 right-1/4 translate-x-16"
                initial={{ y: 0, rotate: -40, scaleX: -1 }}
                transition={{
                  y: {
                    duration: 5,
                    repeat: Infinity,
                    repeatType: 'reverse',
                    ease: 'easeInOut',
                  },
                  rotate: {
                    duration: 8,
                    repeat: Infinity,
                    repeatType: 'reverse',
                    ease: 'easeInOut',
                  },
                  scale: {
                    duration: 10,
                    repeat: Infinity,
                    repeatType: 'reverse',
                    ease: 'easeInOut',
                  },
                }}
              >
                <div className="relative">
                  <div className="absolute inset-0 bg-[#EA384D]/10 blur-xl rounded-full animate-pulse" />
                  <Image
                    alt="Vampires Axe"
                    className="w-48 h-48 object-contain relative z-10 drop-shadow-[0_0_15px_rgba(234,173,56,0.46)]"
                    src={vampiresAxe}
                  />
                </div>
              </motion.div>
              <motion.div
                animate={{
                  y: [-10, 10],
                  rotate: [-40, -60],
                  scale: [1, 1.05, 1],
                }}
                className="absolute top-1/2 right-[50%]"
                initial={{ y: 0, rotate: 40, scale: 1 }}
                transition={{
                  y: {
                    duration: 4.8,
                    repeat: Infinity,
                    repeatType: 'reverse',
                    ease: 'easeInOut',
                  },
                  rotate: {
                    duration: 7.5,
                    repeat: Infinity,
                    repeatType: 'reverse',
                    ease: 'easeInOut',
                  },
                  scale: {
                    duration: 9.5,
                    repeat: Infinity,
                    repeatType: 'reverse',
                    ease: 'easeInOut',
                  },
                }}
              >
                <div className="relative">
                  <div className="absolute inset-0 bg-[#EA384D]/10 blur-xl rounded-full animate-pulse" />
                  <Image
                    alt="Vampire Gun"
                    className="w-48 h-48 object-contain relative z-10 drop-shadow-[0_0_15px_rgba(234,173,56,0.46)]"
                    src={vampireGun}
                  />
                </div>
              </motion.div>
            </motion.div>
          </div>
        </section>

        {/* Stats Section */}
        <section className="border-y border-[#EA384D]/10 bg-[#0F121C]/70 backdrop-blur-md">
          <div className="container mx-auto px-4 py-6 sm:py-8">
            <div className="grid grid-cols-1 xs:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
              <StatisticCard compact icon={HeadphonesIcon} label="Live Support" value="24/7" />
              <StatisticCard
                compact
                delay={0.1}
                icon={Package}
                label="Available Items"
                value={50000}
              />
              <StatisticCard
                compact
                delay={0.2}
                icon={BarChart3}
                label="Completed Trades"
                value={2000000}
              />
              <StatisticCard
                compact
                delay={0.3}
                icon={Users2}
                label="Active Users"
                value={200000}
              />
            </div>
          </div>
        </section>

        {/* Trading Process Section */}
        <section className="container mx-auto px-4 py-8 sm:py-12 md:py-16 lg:py-24">
          <div className="text-center mb-8 sm:mb-12">
            <Chip className="mb-4 bg-[#EA384D]/10 text-[#EA384D]">How It Works</Chip>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-white mb-4">
              Start Trading in Minutes
            </h2>
            <p className="text-sm sm:text-base text-zinc-400 max-w-2xl mx-auto">
              Follow these simple steps to start trading your MM2 items safely and efficiently
            </p>
          </div>

          <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6">
            <ProcessStep
              description="Sign in with your Roblox account securely through the official Roblox login"
              number={1}
              title="Connect Your Account"
            />
            <ProcessStep
              description="Browse our extensive inventory of MM2 items and select what you want to trade"
              number={2}
              title="Choose Your Items"
            />
            <ProcessStep
              description="Accept the trade offer and receive your items instantly through our automated system"
              number={3}
              title="Complete the Trade"
            />
          </div>
        </section>

        {/* Why Choose Us Section */}
        <section className="container mx-auto px-4 py-8 sm:py-12 md:py-16 lg:py-24">
          <div className="text-center mb-8 sm:mb-12">
            <Chip className="mb-4 bg-[#EA384D]/10 text-[#EA384D]">Why Choose Us</Chip>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-white mb-4">
              Trading Made Simple
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            <FeatureCard
              description="Get your items delivered instantly through our automated system"
              icon={Clock}
              title="Instant Trades"
            />
            <FeatureCard
              description="Earn free items and special rewards every day you trade"
              icon={Gift}
              title="Daily Bonuses"
            />
            <FeatureCard
              description="All items are verified and guaranteed to be legitimate"
              icon={CheckCircle2}
              title="Verified Items"
            />
            <FeatureCard
              description="Join thousands of active traders in our growing community"
              icon={Users}
              title="Active Community"
            />
          </div>
        </section>

        {/* Testimonials Section */}
        <section className="container mx-auto px-4 py-8 sm:py-12 md:py-16 lg:py-24">
          <div className="text-center mb-8 sm:mb-12">
            <Chip className="mb-4 bg-[#EA384D]/10 text-[#EA384D]">Testimonials</Chip>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-white mb-4">
              What Our Traders Say
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6">
            <TestimonialCard
              comment="Best MM2 trading site I've used! Got my dream knife instantly without any issues."
              name="Alex_Gaming"
              rating={5}
            />
            <TestimonialCard
              comment="The automated trading system is amazing. No more waiting for traders to respond!"
              name="ProTrader123"
              rating={5}
            />
            <TestimonialCard
              comment="Great prices and huge inventory. Finally completed my godly collection!"
              name="MM2_Collector"
              rating={5}
            />
          </div>
        </section>

        {/* FAQ Section */}
        <section className="container mx-auto px-4 py-8 sm:py-12 md:py-16 lg:py-24">
          <div className="text-center mb-8 sm:mb-12">
            <Chip className="mb-4 bg-[#EA384D]/10 text-[#EA384D]">FAQ</Chip>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-white mb-4">
              Frequently Asked Questions
            </h2>
            <p className="text-sm sm:text-base text-zinc-400 max-w-2xl mx-auto">
              Find answers to common questions about trading on BloxSwaps
            </p>
          </div>
          <FrequentlyQuestions />
        </section>

        {/* CTA Section */}
        <section className="container mx-auto px-4 py-8 sm:py-12 md:py-16 lg:py-24">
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
                  endContent={<ArrowRight className="w-4 h-4" />}
                  size="lg"
                >
                  Start Trading Now
                </Button>
              </div>
              <div className="flex items-center justify-center min-h-full">
                <motion.div
                  className="w-full h-full"
                  initial={{ opacity: 0 }}
                  transition={{
                    duration: 0.8,
                    ease: 'easeOut',
                  }}
                  whileInView={{ opacity: 1 }}
                >
                  <Image
                    priority
                    alt="BloxSwaps Mascot"
                    className="object-none absolute bottom-0 right-0 min-h-full"
                    height={400}
                    src="/images/bloxswaps-mascot.png"
                    width={400}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#D31027] to-transparent opacity-30" />
                </motion.div>
              </div>
            </div>
          </Card>
        </section>

        {/* Footer */}
        <Footer />
      </div>
    </div>
  );
};

export default Client;
