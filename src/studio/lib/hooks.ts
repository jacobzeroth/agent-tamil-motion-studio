import { useCallback, useEffect, useRef, useState } from "react";

export interface PollingState<T> {
  data: T | null;
  error: Error | null;
  loading: boolean;
  refresh: () => Promise<void>;
  setData: React.Dispatch<React.SetStateAction<T | null>>;
}

/**
 * Fetch once, then poll while the tab is visible. `intervalMs = 0` disables
 * polling (manual refresh only). The callback is kept in a ref so the poll
 * loop is not restarted by an inline arrow function on every render.
 */
export function usePolling<T>(
  load: () => Promise<T>,
  intervalMs = 0,
  deps: unknown[] = [],
  enabled = true,
): PollingState<T> {
  const loadRef = useRef(load);
  loadRef.current = load;
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState(true);
  const depsKey = JSON.stringify(deps);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    try {
      const next = await loadRef.current();
      // Skip no-op updates: polling identical payloads every few seconds
      // re-renders the whole tree for nothing (and widens the window for
      // DOM-mutating browser extensions to break React commits).
      setData((previous) =>
        previous !== null && JSON.stringify(previous) === JSON.stringify(next)
          ? previous
          : next,
      );
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause : new Error(String(cause)));
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    let cancelled = false;
    if (!enabled) {
      setLoading(false);
      return () => {
        cancelled = true;
      };
    }
    setLoading(true);
    void (async () => {
      try {
        const next = await loadRef.current();
        if (!cancelled) {
          setData((previous) =>
            previous !== null && JSON.stringify(previous) === JSON.stringify(next)
              ? previous
              : next,
          );
          setError(null);
          setLoading(false);
        }
      } catch (cause) {
        if (!cancelled) {
          setError(cause instanceof Error ? cause : new Error(String(cause)));
          setLoading(false);
        }
      }
    })();

    if (!intervalMs) {
      return () => {
        cancelled = true;
      };
    }
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, intervalMs);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [depsKey, intervalMs, enabled, refresh]);

  return { data, error, loading, refresh, setData };
}

export function useDocumentTitle(title: string): void {
  useEffect(() => {
    const previous = document.title;
    document.title = `${title} · AGENT TAMIL`;
    return () => {
      document.title = previous;
    };
  }, [title]);
}
