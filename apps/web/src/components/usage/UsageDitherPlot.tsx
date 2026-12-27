import { useEffect, useEffectEvent, useRef } from "react";

import { createDitherPlot, type DitherSeries } from "~/lib/ditherPlot";

/** Fills its positioned parent with the series, drawn in the same small squares as the meters. */
export function UsageDitherPlot({
  series,
  version,
}: {
  readonly series: readonly DitherSeries[];
  /** Names the data: a new one redraws. */
  readonly version: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const plotRef = useRef<ReturnType<typeof createDitherPlot>>(null);
  const update = useEffectEvent((next: string) => plotRef.current?.setSeries(series, next));

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- holds the canvas renderer's frames and observers until unmount
  useEffect(() => {
    if (!canvasRef.current) return;
    const plot = createDitherPlot(canvasRef.current);
    plotRef.current = plot;
    return () => plot.destroy();
  }, []);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- hands the series to the canvas renderer, which animates from what it last drew
  useEffect(() => {
    update(version);
  }, [version]);

  return (
    <span aria-hidden data-usage-dither-plot="">
      <canvas ref={canvasRef} />
    </span>
  );
}
