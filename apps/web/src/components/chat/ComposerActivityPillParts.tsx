import { observeResize } from "~/lib/observeResize";
import { TraceSignal } from "./TraceSignal";
import "./ComposerActivityPill.css";

/** The pill's working light. Shared with the window-wide voice indicator, which draws the same pill. */
export function ActivitySpinner() {
  return (
    <span aria-hidden data-activity="spark">
      <TraceSignal pattern="busy" className="size-[15px] text-current" />
    </span>
  );
}

// Measure the natural content, never the animated frame. Its bottom stays pinned to the composer.
export function measurePill(content: HTMLDivElement | null) {
  const frame = content?.parentElement;
  if (!content || !frame) return;
  const stack = frame.closest<HTMLElement>("[data-chat-composer-stack]");
  const measure = () => {
    frame.style.width = content.offsetWidth + "px";
    frame.style.height = content.offsetHeight + "px";
    // The new-thread heading already leaves space for the summary. Move it by just the list height.
    const headline = stack?.querySelector<HTMLElement>("[data-draft-headline]");
    if (headline) {
      const stash = content.querySelector<HTMLElement>("[data-composer-stash-drawer]");
      headline.style.setProperty("--stash-height", (stash?.offsetHeight ?? 0) + "px");
    }
  };
  measure();
  return observeResize(content, measure);
}
