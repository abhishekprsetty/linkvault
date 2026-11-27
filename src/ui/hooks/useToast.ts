import { useCallback, useEffect, useState } from "react";

const TOAST_MIN_MS = 3_000;
// Long messages (errors with a reason) stay up long enough to read.
const TOAST_MS_PER_CHAR = 55;

export function useToast(): { message: string | null; show(message: string): void } {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), Math.max(TOAST_MIN_MS, message.length * TOAST_MS_PER_CHAR));
    return () => clearTimeout(timer);
  }, [message]);

  const show = useCallback((text: string) => setMessage(text), []);
  return { message, show };
}
