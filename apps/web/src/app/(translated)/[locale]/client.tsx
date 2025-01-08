'use client';

import Footer from '@web/src/components/Footer';
import { CTASection } from '@web/src/components/home/CTASection';
import { FAQSection } from '@web/src/components/home/FAQSection';
import { FeaturesSection } from '@web/src/components/home/FeaturesSection';
import { HeroSection } from '@web/src/components/home/HeroSection';
import { ProcessSection } from '@web/src/components/home/ProcessSection';
import { StatsSection } from '@web/src/components/home/StatsSection';
import { TestimonialsSection } from '@web/src/components/home/TestimonialsSection';

const Client = () => {
  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#EA384D]/20 via-[#0F121C] to-[#0F121C] relative -mt-16">
      <div className="relative z-10">
        <HeroSection />
        <StatsSection />
        <ProcessSection />
        <FeaturesSection />
        <TestimonialsSection />
        <FAQSection />
        <CTASection />
        <Footer />
      </div>
    </div>
  );
};

export default Client;
