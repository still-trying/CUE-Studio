"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface Result<T> {
  key: string;
  data?: T;
  error?: unknown;
}

/**
 * Loads data for a screen. `key` identifies the request (change it to reload,
 * for example when a filter changes). State is only set from async callbacks.
 */
export function useRequest<T>(load: () => Promise<T>, key: string) {
  const [nonce, setNonce] = useState(0);
  const [result, setResult] = useState<Result<T> | null>(null);
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });
  const fullKey = `${key}#${nonce}`;

  useEffect(() => {
    let cancelled = false;
    loadRef.current().then(
      (data) => !cancelled && setResult({ key: fullKey, data }),
      (error) => !cancelled && setResult({ key: fullKey, error }),
    );
    return () => {
      cancelled = true;
    };
  }, [fullKey]);

  const current = result?.key === fullKey ? result : null;
  const mutate = useCallback(
    (update: (data: T) => T) =>
      setResult((r) => (r && r.data !== undefined ? { ...r, data: update(r.data) } : r)),
    [],
  );

  return {
    data: current?.data,
    error: current?.error,
    loading: current === null,
    reload: () => setNonce((n) => n + 1),
    mutate,
  };
}
