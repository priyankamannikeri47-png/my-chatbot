import { useCallback, useEffect, useState } from "react";
import { aivoApi } from "../services/api.ts";
import type { ToolsStatusResponse } from "../types/index.ts";

export function useToolsStatus() {
  const [status, setStatus] = useState<ToolsStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const next = await aivoApi.getToolsStatus();
      setStatus(next);
    } catch {
      // Leave null when unreachable; individual endpoints still surface detailed errors
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { status, loading, refresh };
}
