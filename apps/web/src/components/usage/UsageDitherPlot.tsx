import { useEffect, useEffectEvent, useRef } from "react";

import { useInterfaceLook } from "~/interfaceLook";
import { createDitherPlot, type DitherSeries } from "~/lib/ditherPlot";

interface UsageDitherPlotProps {
  readonly series: readonly DitherSeries[];
  /** Names the data: a new one redraws. */
  readonly version: string;
}

/** Fills its positioned parent with the series, in small squares like the meters or smooth. */
export function UsageDitherPlot(props: UsageDitherPlotProps) {
  const { squares } = useInterfaceLook();
  // The renderer keeps its style for life, so the other one starts over.
  return <Plot key={squares ? "squares" : "smooth"} {...props} dither={squares} />;
}

function Plot({ series, version, dither }: UsageDitherPlotProps & { readonly dither: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const plotRef = useRef<ReturnType<typeof createDitherPlot>>(null);
  const update = useEffectEvent((next: string) => plotRef.current?.setSeries(series, next));

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- holds the canvas renderer's frames and observers until unmount
  useEffect(() => {
    if (!canvasRef.current) return;
    const plot = createDitherPlot(canvasRef.current, { dither });
    plotRef.current = plot;
    return () => plot.destroy();
  }, [dither]);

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
