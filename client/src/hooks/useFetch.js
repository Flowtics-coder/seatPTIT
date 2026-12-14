import { useCallback, useEffect, useState } from 'react';

const useFetch = (fetcher, deps = [], { skip = false } = {}) => {
  const [state, setState] = useState({ data: null, meta: null, loading: !skip, error: null });
  const [tick, setTick] = useState(0);
  const refetch = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    if (skip) {
      setState((s) => (s.loading ? { ...s, loading: false } : s));
      return undefined;
    }
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: null }));
    Promise.resolve()
      .then(() => fetcher())
      .then((envelope) => {
        if (!cancelled) setState({ data: envelope.data, meta: envelope.meta ?? null, loading: false, error: null });
      })
      .catch((error) => {
        if (!cancelled) setState((s) => ({ ...s, loading: false, error }));
      });
    return () => {
      cancelled = true;
    };
  }, [...deps, skip, tick]);

  return { ...state, refetch };
};

export default useFetch;
