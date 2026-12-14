import { useCallback, useEffect, useState } from 'react';

const read = (key, initialValue) => {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return initialValue;
    return typeof initialValue === 'string' ? raw : JSON.parse(raw);
  } catch {
    return initialValue;
  }
};

const useLocalStorage = (key, initialValue) => {
  const [value, setState] = useState(() => read(key, initialValue));

  const setValue = useCallback(
    (next) => setState((prev) => (typeof next === 'function' ? next(prev) : next)),
    []
  );

  useEffect(() => {
    try {
      localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
  }, [key, value]);

  return [value, setValue];
};

export default useLocalStorage;
