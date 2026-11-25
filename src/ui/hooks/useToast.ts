import { useCallback, useEffect, useState } from "react";

const TOAST_MS = 3_000;

export function useToast(): { message: string | null; show(message: string): void } {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [message]);

  const show = useCallback((text: string) => setMessage(text), []);
  return { message, show };
}
