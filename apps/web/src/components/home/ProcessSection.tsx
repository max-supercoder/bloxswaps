import { Chip } from '@nextui-org/react';
import { ProcessStep } from './ProcessStep';

export const ProcessSection = () => {
  return (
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
  );
};
