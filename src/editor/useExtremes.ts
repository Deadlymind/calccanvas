"use client";
import { useEffect, useState } from "react";
import type { Config } from "@/engine/config";
import { type Extremes, searchExtremes } from "@/engine/extremes";
import { today } from "@/engine/kit";

/** The smallest and largest order, searched for between two frames so that nothing stutters. */
export function useExtremes(config: Config): Extremes | null {
  const [found, setFound] = useState<Extremes | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const search = searchExtremes(config, today());
    const work = () => {
      const until = performance.now() + 8;
      let step = search.next();
      while (!step.done && performance.now() < until) step = search.next();
      if (step.done) setFound(step.value);
      else timer = setTimeout(work);
    };
    // Waits until the typing stops.
    timer = setTimeout(work, 260);
    return () => clearTimeout(timer);
  }, [config]);
  return found;
}
