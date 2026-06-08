import { useEffect, useState } from "react";

// Returns false on the server and during the first client render, then true.
// Use to gate time-derived branches (e.g. "ended" vs countdown) so cached SSR
// HTML doesn't disagree with the client clock and trigger a hydration mismatch.
export function useHasMounted(): boolean {
  const [hasMounted, setHasMounted] = useState(false);
  useEffect(() => setHasMounted(true), []);
  return hasMounted;
}
