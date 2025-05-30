'use client';

import { useState, useEffect } from 'react';
import { usePreview } from '@/contexts/PreviewContext';

interface UsePreviewContentOptions {
  endpoint: string;
  locale: string;
  enabled?: boolean;
}

export function usePreviewContent<T>({ 
  endpoint, 
  locale, 
  enabled = true 
}: UsePreviewContentOptions) {
  const { isPreviewMode, previewSecret, isValidPreview } = usePreview();
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || !isPreviewMode || !isValidPreview || !previewSecret) {
      setData(null);
      setLoading(false);
      setError(null);
      return;
    }

    const fetchPreviewContent = async () => {
      setLoading(true);
      setError(null);

      try {
        const url = new URL(endpoint, window.location.origin);
        url.searchParams.set('secret', previewSecret);
        url.searchParams.set('locale', locale);

        const response = await fetch(url.toString());
        
        if (!response.ok) {
          throw new Error(`Failed to fetch preview content: ${response.statusText}`);
        }

        const result = await response.json();
        setData(result);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
        setData(null);
      } finally {
        setLoading(false);
      }
    };

    fetchPreviewContent();
  }, [endpoint, locale, isPreviewMode, previewSecret, isValidPreview, enabled]);

  return {
    data,
    loading,
    error,
    isPreviewMode: isPreviewMode && isValidPreview,
  };
}
