"use client";

import { useEffect, useMemo, useState } from "react";
import type { LightBulbSpec } from "@/themes/types";
import {
  detectCoverWires,
  getCachedCoverWires,
  layoutBulbsOnWires,
  type WirePath,
} from "@/lib/bulbWires";

/** Detects light-string wires drawn on a cover image (null while unknown / no url). */
export function useCoverWires(
  url: string | null | undefined,
  aspect: number,
): WirePath[] | null {
  const key = url ? `${aspect.toFixed(4)}|${url}` : "";
  const [state, setState] = useState<{ key: string; wires: WirePath[] } | null>(() => {
    if (!url) return null;
    const cached = getCachedCoverWires(url, aspect);
    return cached ? { key, wires: cached } : null;
  });

  useEffect(() => {
    if (!url) return;
    if (getCachedCoverWires(url, aspect)) return;
    let cancelled = false;
    detectCoverWires(url, aspect).then((wires) => {
      if (!cancelled) setState({ key, wires });
    });
    return () => {
      cancelled = true;
    };
  }, [url, aspect, key]);

  if (!url) return null;
  if (state?.key === key) return state.wires;
  return getCachedCoverWires(url, aspect) ?? null;
}

/** Auto-hangs template bulbs on detected wires; null when no usable wires. */
export function useSmartBulbLayout(
  url: string | null | undefined,
  aspect: number,
  template: LightBulbSpec[],
): LightBulbSpec[] | null {
  const wires = useCoverWires(url, aspect);
  return useMemo(
    () => (wires && wires.length > 0 ? layoutBulbsOnWires(template, wires) : null),
    [wires, template],
  );
}
