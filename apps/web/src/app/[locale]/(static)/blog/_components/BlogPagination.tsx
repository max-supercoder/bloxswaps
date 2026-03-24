import Link from "next/link";

interface BlogPaginationProps {
  safePage: number;
  totalPages: number;
  prevHref: { pathname: string; query?: { page: number } };
  nextHref: { pathname: string; query?: { page: number } };
  previousLabel: string;
  nextLabel: string;
}

export default function BlogPagination({
  safePage,
  totalPages,
  prevHref,
  nextHref,
  previousLabel,
  nextLabel,
}: BlogPaginationProps) {
  if (totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-center gap-4 pt-12">
      {safePage > 1 ? (
        <Link
          href={prevHref}
          className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-dark-blue-two border border-blueGrey/20 text-white hover:border-primary-500/40 hover:text-primary-400 transition-all duration-200 text-sm font-medium"
        >
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <title>Previous page</title>
            <path
              d="M10 19l-7-7m0 0l7-7m-7 7h18"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
            />
          </svg>
          {previousLabel}
        </Link>
      ) : (
        <span className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-dark-blue-two border border-blueGrey/10 text-white/30 text-sm font-medium cursor-not-allowed">
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <title>Previous page disabled</title>
            <path
              d="M10 19l-7-7m0 0l7-7m-7 7h18"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
            />
          </svg>
          {previousLabel}
        </span>
      )}

      <span className="text-white/50 text-sm">
        {safePage} / {totalPages}
      </span>

      {safePage < totalPages ? (
        <Link
          href={nextHref}
          className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-dark-blue-two border border-blueGrey/20 text-white hover:border-primary-500/40 hover:text-primary-400 transition-all duration-200 text-sm font-medium"
        >
          {nextLabel}
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <title>Next page</title>
            <path
              d="M14 5l7 7m0 0l-7 7m7-7H3"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
            />
          </svg>
        </Link>
      ) : (
        <span className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-dark-blue-two border border-blueGrey/10 text-white/30 text-sm font-medium cursor-not-allowed">
          {nextLabel}
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <title>Next page disabled</title>
            <path
              d="M14 5l7 7m0 0l-7 7m7-7H3"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
            />
          </svg>
        </span>
      )}
    </div>
  );
}
