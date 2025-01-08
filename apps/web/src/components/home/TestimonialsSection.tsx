import { Chip } from '@nextui-org/react';
import { TestimonialCard } from './TestimonialCard';

export const TestimonialsSection = () => {
  return (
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
  );
};
