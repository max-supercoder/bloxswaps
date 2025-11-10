"use client";

import { FAQCategories } from "@web/src/components/faq/FAQCategories";
import { FAQFeatured } from "@web/src/components/faq/FAQFeatured";
import { FAQHero } from "@web/src/components/faq/FAQHero";
import { useState } from "react";

interface FAQQuestionSchemaItem {
  "@type": "Question";
  name: string;
  acceptedAnswer: {
    "@type": "Answer";
    text: string;
  };
}

interface FAQPageClientProps {
  faqSchema: {
    "@context": string;
    "@type": string;
    mainEntity: FAQQuestionSchemaItem[];
  } | null;
}

export default function FAQPageClient({ faqSchema }: FAQPageClientProps) {
  const [searchTerm, setSearchTerm] = useState("");

  return (
    <main className="bg-primary min-h-screen pb-16 px-0 md:px-4 lg:px-8 relative">
      {faqSchema && (
        <script
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
          type="application/ld+json"
        />
      )}
      <div className="absolute inset-0 bg-custom-radial opacity-50 z-0" />
      <div className="absolute bottom-0 left-0 right-0 h-1/2 bg-gradient-to-t from-primary to-transparent z-0" />
      <FAQHero searchTerm={searchTerm} setSearchTerm={setSearchTerm} />
      <div className="container mx-auto px-4 z-10 relative">
        <FAQFeatured searchTerm={searchTerm} />
        <FAQCategories searchTerm={searchTerm} setSearchTerm={setSearchTerm} />
      </div>
    </main>
  );
}
