import { Link } from "@web/src/i18n/navigation";
import {
  type BreadcrumbItemSchema,
  generateBreadcrumbListSchema,
} from "@web/src/utils/seo";
import type { Locale } from "../i18n/utils";
import JsonLd from "./JsonLd";

interface BreadcrumbsProps {
  items: BreadcrumbItemSchema[];
  locale: Locale;
  renderSchema?: boolean;
}

export function Breadcrumbs({
  items,
  locale,
  renderSchema = true,
}: BreadcrumbsProps) {
  // Generate JSON-LD structured data using the new function
  const jsonLd = generateBreadcrumbListSchema(items, locale);

  return (
    <>
      {renderSchema && <JsonLd data={jsonLd} />}
      <nav aria-label="Breadcrumb" className="mb-2 sm:mb-3">
        <ol className="flex flex-wrap items-center space-x-2 text-sm">
          {items.map((item, index) => (
            <li key={item.href.toString()} className="flex items-center">
              {index > 0 && (
                <svg
                  className="w-4 h-4 mx-2 text-white/40 rtl:rotate-180"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <title>Breadcrumb separator</title>
                  <path
                    d="M9 5l7 7-7 7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                  />
                </svg>
              )}
              {index === items.length - 1 ? (
                <span className="text-white/60">{item.label}</span>
              ) : (
                <Link
                  className="text-accent-hover hover:text-accent-hover transition-colors"
                  href={item.href}
                >
                  {item.label}
                </Link>
              )}
            </li>
          ))}
        </ol>
      </nav>
    </>
  );
}
