import "./UsageMeter.css";

import { useEffect, useRef, type CSSProperties } from "react";

import { createDitherMeter, DITHER_SHADES } from "~/lib/ditherMeter";

/**
 * A level drawn in small squares that thin out at its end, in the text color of its parent. It
 * fills that parent, which sets the size, the corners and the name for screen readers.
 */
export function UsageMeter({
  fill,
  mark = null,
}: {
  /** 0 to 100. */
  readonly fill: number;
  /** Cuts a line into the bar at this percent, where an even pace would be. */
  readonly mark?: number | null;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const restRef = useRef<HTMLSpanElement>(null);
  const meterRef = useRef<ReturnType<typeof createDitherMeter>>(null);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- holds the SVG renderer's frames and observers until unmount
  useEffect(() => {
    if (!svgRef.current) return;
    // Clipped rather than moved, so the squares behind stay put while the level slides over them.
    const meter = createDitherMeter(svgRef.current, 0, (width) => {
      restRef.current?.style.setProperty("clip-path", `inset(0 0 0 ${width}px)`);
    });
    meterRef.current = meter;
    return () => meter.destroy();
  }, []);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- hands the level to the SVG renderer, which animates from what it last drew
  useEffect(() => {
    meterRef.current?.setFill(fill);
  }, [fill]);

  return (
    <span
      aria-hidden
      data-usage-dither=""
      data-marked={mark === null ? undefined : ""}
      style={
        {
          "--usage-level": `${fill}%`,
          // Keeps the whole line on the bar at both ends.
          ...(mark === null ? {} : { "--usage-mark": `clamp(3px, ${mark}%, calc(100% - 3px))` }),
        } as CSSProperties
      }
    >
      <span data-usage-dither-bar="">
        <span ref={restRef} data-usage-dither-rest="" />
        <svg ref={svgRef} shapeRendering="crispEdges" fill="currentColor">
          {DITHER_SHADES.map((opacity) => (
            <path key={opacity} opacity={opacity} />
          ))}
        </svg>
      </span>
      {mark === null ? null : <span data-usage-dither-mark="" />}
    </span>
  );
}
