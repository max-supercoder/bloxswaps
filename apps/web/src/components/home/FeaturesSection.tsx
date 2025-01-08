import { Chip } from '@nextui-org/react';
import { CheckCircle2, Clock, Gift, Users } from 'lucide-react';
import { FeatureCard } from './FeatureCard';

export const FeaturesSection = () => {
  return (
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
  );
};
