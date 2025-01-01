'use client';

import { Button, Card, Chip, Divider } from '@nextui-org/react';
import FrequentlyQuestions from '@web/src/components/faq';
import { useCountAnimation } from '@web/src/hooks/useCountAnimation';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Gift,
  HeadphonesIcon,
  Package,
  Star,
  Users,
  Users2,
} from 'lucide-react';
import Image from 'next/image';
const StatisticCard = ({
  value,
  label,
  delay = 0,
  icon: Icon,
}: {
  value: number | string;
  label: string;
  delay?: number;
  icon: any;
}) => {
  // Call hook unconditionally at the top level
  const animatedCount = useCountAnimation(typeof value === 'number' ? value : 0);
  const displayValue = typeof value === 'number' ? animatedCount.toLocaleString() : value;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      transition={{ delay }}
      viewport={{ once: true }}
      whileInView={{ opacity: 1, y: 0 }}
    >
      <Card className="p-6 bg-[#0F121C]/50 backdrop-blur-sm border-[#EA384D]/20 hover:border-[#EA384D]/40 transition-all duration-300">
        <div className="flex flex-col items-center text-center gap-4">
          <div className="p-3 rounded-full bg-[#EA384D]/10">
            <Icon className="w-6 h-6 text-[#EA384D]" />
          </div>
          <div>
            <div className="text-3xl font-bold text-white mb-2">
              <motion.span className="bg-[linear-gradient(to_right,_#EA384D,_#D31027)] bg-clip-text text-transparent">
                {displayValue}
              </motion.span>
            </div>
            <div className="text-sm text-zinc-400">{label}</div>
          </div>
        </div>
      </Card>
    </motion.div>
  );
};

const ProcessStep = ({
  number,
  title,
  description,
}: {
  number: number;
  title: string;
  description: string;
}) => (
  <Card className="p-6 bg-[#0F121C]/50 backdrop-blur-sm border-[#EA384D]/20">
    <div className="flex items-start gap-4">
      <div className="flex-shrink-0 w-10 h-10 rounded-full bg-[#EA384D]/20 flex items-center justify-center">
        <span className="text-[#EA384D] font-bold">{number}</span>
      </div>
      <div>
        <h3 className="text-white font-bold mb-2">{title}</h3>
        <p className="text-zinc-400 text-sm">{description}</p>
      </div>
    </div>
  </Card>
);

const TestimonialCard = ({
  name,
  rating,
  comment,
}: {
  name: string;
  rating: number;
  comment: string;
}) => (
  <Card className="p-6 bg-[#0F121C]/50 backdrop-blur-sm border-[#EA384D]/20">
    <div className="flex items-center gap-2 mb-3">
      {Array.from({ length: rating }).map((_, i) => (
        <Star key={i} className="w-4 h-4 text-[#EA384D] fill-[#EA384D]" />
      ))}
    </div>
    <p className="text-zinc-400 text-sm mb-4">{comment}</p>
    <p className="text-white font-semibold">{name}</p>
  </Card>
);

export default function NewHomePage() {
  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#EA384D]/20 via-[#0F121C] to-[#0F121C] relative -mt-16">
      <div className="relative z-10">
        {/* Hero Section */}
        <section className="container mx-auto px-4 py-16 md:py-24">
          <div className="grid lg:grid-cols-2 gap-8 items-center">
            <motion.div
              animate={{ opacity: 1, x: 0 }}
              className="space-y-6"
              initial={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.5 }}
            >
              <Chip className="bg-[linear-gradient(95deg,_rgba(234,_56,_77,_0.15)_0.03%,_rgba(211,_16,_39,_0.15)_99.97%)] text-[#EA384D] hover:bg-[#EA384D]/20 transition-colors py-2 px-4">
                Premium Trading Platform
              </Chip>
              <h1 className="text-4xl md:text-6xl font-bold text-white">
                Unleash Your
                <span className="block bg-[linear-gradient(to_right,_#EA384D,_#D31027)] bg-clip-text text-transparent py-2">
                  Trading Power
                </span>
              </h1>
              <p className="text-lg text-zinc-400 max-w-[600px]">
                Join the elite trading community. Experience lightning-fast trades, unmatched
                security, and the most extensive inventory of premium Murder Mystery 2 items.
              </p>
              <div className="flex flex-col sm:flex-row gap-4">
                <Button
                  className="bg-[linear-gradient(to_right,_#EA384D,_#D31027)] hover:opacity-90 rounded-md"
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
              className="relative h-[500px] lg:h-[700px]"
              initial={{ opacity: 0, scale: 0.9 }}
              transition={{ duration: 0.5 }}
            >
              <div className="absolute inset-0 bg-[linear-gradient(270deg,_#EA384D_0%,_rgba(9,_11,_18,_0.00)_67%)] opacity-20 blur-3xl rounded-full" />
            </motion.div>
          </div>
        </section>

        {/* Stats Section */}
        <section className="border-y border-[#EA384D]/10 bg-[#0F121C]/70 backdrop-blur-md">
          <div className="container mx-auto px-4 py-12">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
              <StatisticCard icon={HeadphonesIcon} label="Live Support" value="24/7" />
              <StatisticCard delay={0.1} icon={Package} label="Available Items" value={50000} />
              <StatisticCard
                delay={0.2}
                icon={BarChart3}
                label="Completed Trades"
                value={2000000}
              />
              <StatisticCard delay={0.3} icon={Users2} label="Active Users" value={200000} />
            </div>
          </div>
        </section>

        {/* Trading Process Section */}
        <section className="container mx-auto px-4 py-16 md:py-24">
          <div className="text-center mb-12">
            <Chip className="mb-4 bg-[#EA384D]/10 text-[#EA384D]">How It Works</Chip>
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
              Start Trading in Minutes
            </h2>
            <p className="text-zinc-400 max-w-2xl mx-auto">
              Follow these simple steps to start trading your MM2 items safely and efficiently
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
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
        <section className="container mx-auto px-4 py-16 md:py-24">
          <div className="text-center mb-12">
            <Chip className="mb-4 bg-[#EA384D]/10 text-[#EA384D]">Why Choose Us</Chip>
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">Trading Made Simple</h2>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            <Card className="p-6 bg-[#0F121C]/50 backdrop-blur-sm border-[#EA384D]/20">
              <Clock className="h-8 w-8 text-[#EA384D] mb-4" />
              <h3 className="text-white font-bold mb-2">Instant Trades</h3>
              <p className="text-zinc-400 text-sm">
                Get your items delivered instantly through our automated system
              </p>
            </Card>
            <Card className="p-6 bg-[#0F121C]/50 backdrop-blur-sm border-[#EA384D]/20">
              <Gift className="h-8 w-8 text-[#EA384D] mb-4" />
              <h3 className="text-white font-bold mb-2">Daily Bonuses</h3>
              <p className="text-zinc-400 text-sm">
                Earn free items and special rewards every day you trade
              </p>
            </Card>
            <Card className="p-6 bg-[#0F121C]/50 backdrop-blur-sm border-[#EA384D]/20">
              <CheckCircle2 className="h-8 w-8 text-[#EA384D] mb-4" />
              <h3 className="text-white font-bold mb-2">Verified Items</h3>
              <p className="text-zinc-400 text-sm">
                All items are verified and guaranteed to be legitimate
              </p>
            </Card>
            <Card className="p-6 bg-[#0F121C]/50 backdrop-blur-sm border-[#EA384D]/20">
              <Users className="h-8 w-8 text-[#EA384D] mb-4" />
              <h3 className="text-white font-bold mb-2">Active Community</h3>
              <p className="text-zinc-400 text-sm">
                Join thousands of active traders in our growing community
              </p>
            </Card>
          </div>
        </section>

        {/* Testimonials Section */}
        <section className="container mx-auto px-4 py-16 md:py-24">
          <div className="text-center mb-12">
            <Chip className="mb-4 bg-[#EA384D]/10 text-[#EA384D]">Testimonials</Chip>
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">What Our Traders Say</h2>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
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
        <section className="container mx-auto px-4 py-16 md:py-24">
          <div className="text-center mb-12">
            <Chip className="mb-4 bg-[#EA384D]/10 text-[#EA384D]">FAQ</Chip>
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
              Frequently Asked Questions
            </h2>
            <p className="text-zinc-400 max-w-2xl mx-auto">
              Find answers to common questions about trading on BloxSwaps
            </p>
          </div>
          <FrequentlyQuestions />
        </section>

        {/* Updated CTA Section */}
        <section className="container mx-auto px-4 py-16 md:py-24">
          <Card className="p-8 md:p-12 bg-gradient-to-r from-[#EA384D] to-[#D31027] border-none overflow-hidden">
            <div className="grid md:grid-cols-2 gap-8 items-center">
              <div className="text-left relative z-10">
                <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
                  Ready to Start Trading?
                </h2>
                <p className="text-white/80 mb-8">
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
              <div className="relative h-[300px] md:h-[400px] flex items-center justify-center">
                <motion.div
                  className="relative w-full h-full"
                  initial={{ y: 20, opacity: 0 }}
                  transition={{
                    duration: 0.8,
                    ease: 'easeOut',
                  }}
                  whileInView={{ y: 0, opacity: 1 }}
                >
                  <Image
                    priority
                    alt="BloxSwaps Mascot"
                    className="object-contain absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2"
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
        <footer className="border-t border-[#EA384D]/10 bg-[#0F121C]">
          <div className="container mx-auto px-4 py-8">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
              <div>
                <h4 className="text-white font-bold mb-4">Trading</h4>
                <ul className="space-y-2">
                  <li>
                    <Button className="text-zinc-400 hover:text-[#EA384D]" variant="light">
                      How It Works
                    </Button>
                  </li>
                  <li>
                    <Button className="text-zinc-400 hover:text-[#EA384D]" variant="light">
                      Pricing
                    </Button>
                  </li>
                  <li>
                    <Button className="text-zinc-400 hover:text-[#EA384D]" variant="light">
                      Security
                    </Button>
                  </li>
                </ul>
              </div>
              <div>
                <h4 className="text-white font-bold mb-4">Support</h4>
                <ul className="space-y-2">
                  <li>
                    <Button className="text-zinc-400 hover:text-[#EA384D]" variant="light">
                      Help Center
                    </Button>
                  </li>
                  <li>
                    <Button className="text-zinc-400 hover:text-[#EA384D]" variant="light">
                      Contact Us
                    </Button>
                  </li>
                  <li>
                    <Button className="text-zinc-400 hover:text-[#EA384D]" variant="light">
                      FAQ
                    </Button>
                  </li>
                </ul>
              </div>
              <div>
                <h4 className="text-white font-bold mb-4">Legal</h4>
                <ul className="space-y-2">
                  <li>
                    <Button className="text-zinc-400 hover:text-[#EA384D]" variant="light">
                      Terms of Service
                    </Button>
                  </li>
                  <li>
                    <Button className="text-zinc-400 hover:text-[#EA384D]" variant="light">
                      Privacy Policy
                    </Button>
                  </li>
                </ul>
              </div>
              <div>
                <h4 className="text-white font-bold mb-4">Community</h4>
                <ul className="space-y-2">
                  <li>
                    <Button className="text-zinc-400 hover:text-[#EA384D]" variant="light">
                      Discord
                    </Button>
                  </li>
                  <li>
                    <Button className="text-zinc-400 hover:text-[#EA384D]" variant="light">
                      Twitter
                    </Button>
                  </li>
                  <li>
                    <Button className="text-zinc-400 hover:text-[#EA384D]" variant="light">
                      Blog
                    </Button>
                  </li>
                </ul>
              </div>
            </div>
            <Divider className="my-8 bg-[#EA384D]/10" />
            <div className="text-center text-zinc-400 text-sm">
              © 2024 BloxSwaps. All rights reserved.
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
