/**
 * useCmsContent — reusable hook for fetching CMS content from MongoDB via backend API.
 *
 * Fetches the content on mount (every page load), falls back to `defaultContent`
 * if the backend returns nothing or is unreachable.
 *
 * Usage:
 *   const { content, loading, error } = useCmsContent('homepage', INITIAL_HOMEPAGE);
 */

import { useState, useEffect } from 'react';
import { api } from '../services/api';

/**
 * @param {string} key           - CMS content key (e.g. 'homepage', 'about', 'faqs')
 * @param {object|array} defaultContent  - Fallback if backend returns nothing
 * @returns {{ content, loading, error }}
 */
export function useCmsContent(key, defaultContent) {
  const [content, setContent] = useState(defaultContent);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!key) {
      setLoading(false);
      return;
    }

    let isMounted = true;
    setLoading(true);
    setError(null);

    api.content.get(key)
      .then((res) => {
        if (!isMounted) return;
        if (res && res.data !== undefined) {
          setContent(res.data);
        }
        // If backend returns 404 or no data, we keep defaultContent
      })
      .catch((err) => {
        if (!isMounted) return;
        // Don't surface 404s as errors — it just means no CMS record yet
        if (err.status !== 404) {
          setError(err.message || 'Failed to load content.');
        }
        // Keep defaultContent on any error
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => { isMounted = false; };
  }, [key]);

  return { content, loading, error };
}

export default useCmsContent;
