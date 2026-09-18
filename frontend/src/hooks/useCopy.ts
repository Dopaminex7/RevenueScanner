import { useCallback, useState } from "react";
import { copyToClipboard } from "../utils/copy";

export function useCopy(timeoutMs = 2000) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  const copy = useCallback(
    async (text: string) => {
      setFailed(false);
      const ok = await copyToClipboard(text);
      setCopied(ok);
      setFailed(!ok);
      window.setTimeout(() => (ok ? setCopied(false) : setFailed(false)), timeoutMs);
      return ok;
    },
    [timeoutMs]
  );

  return { copied, failed, copy };
}
