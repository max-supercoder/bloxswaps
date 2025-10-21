import { Link } from '@web/src/i18n/navigation';
import { BreadcrumbItemSchema, generateBreadcrumbListSchema } from '@web/src/utils/seo';
import { Locale } from '../i18n/request';

interface BreadcrumbsProps {
  items: BreadcrumbItemSchema[];
  locale: Locale;
  renderSchema?: boolean;
}

export function Breadcrumbs({ items, locale, renderSchema = true }: BreadcrumbsProps) {
  // Generate JSON-LD structured data using the new function
  const jsonLd = generateBreadcrumbListSchema(items, locale);

  return (
    <>
      {renderSchema && (
        <script
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
          type="application/ld+json"
        />
      )}
      <nav aria-label="Breadcrumb" className="mb-2 sm:mb-3">
        <ol className="flex flex-wrap items-center space-x-2 text-sm">
          {items.map((item, index) => (
            <li key={item.href.toString()} className="flex items-center">
              {index > 0 && (
                <svg
                  className="w-4 h-4 mx-2 text-white/40"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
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
                  className="text-primary-400 hover:text-primary-300 transition-colors"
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
