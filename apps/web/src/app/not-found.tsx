import ErrorDisplay from '@web/src/components/ui/common/ErrorDisplay';

export default function NotFound() {
  return (
    <ErrorDisplay
      message="We couldn't find the page you were looking for. It might have been moved or deleted."
      returnLink="/"
      returnText="Return to Home"
      title="Page Not Found"
    />
  );
}
