import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { useNavigate, useParams } from "@tanstack/react-router";
import { useRef, useState } from "react";

import { useNowMinute } from "../../hooks/useNowMinute";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import { useInterfaceLook } from "../../interfaceLook";
import { useOwnerWindow } from "../../lib/ownerWindow";
import { cn } from "../../lib/utils";
import { useQuietThreadShells } from "../../state/entities";
import { buildThreadRouteParams, resolveThreadRouteRef } from "../../threadRoutes";
import { PresenceBadge, moodOf, useLatest } from "./CaptainCard";
import { useLastVisited } from "./CaptainSidebar";
import {
  activityOf,
  type Captain,
  type CaptainPresence,
  chiefOf,
  type CrewMember,
  islandLine,
  partitionSidebar,
  threadKeyOf,
  threadPresence,
} from "./captains.logic";
import { PixelAvatar } from "./PixelAvatar";

const SHOWN_CREW = 4;
const PILL_CLASS = "flex h-8 items-center gap-2 rounded-3xl px-2 text-sm";
const URGENCY: Record<CaptainPresence, number> = { attention: 0, working: 1, unread: 2, idle: 3 };

/** What the chief of staff is up to, in the main window's title bar. A phone has no room for it. */
export function ChiefIsland() {
  const isMainWindow = useOwnerWindow() === window;
  const isNarrow = useMediaQuery("max-md");
  return useInterfaceLook().chiefIsland && isMainWindow && !isNarrow ? <LiveIsland /> : null;
}

function LiveIsland() {
  const now = `${useNowMinute()}:00.000Z`;
  const lastVisited = useLastVisited();
  const routeRef = resolveThreadRouteRef(useParams({ strict: false }));
  const { captains } = partitionSidebar(useQuietThreadShells(), {
    now,
    showsInWorking: () => false,
  });
  const chief = chiefOf(captains);
  // Its own chat already says all of this.
  if (chief === null || routeRef?.threadId === chief.thread.id) return null;
  const presenceOf = ({ thread }: Captain) => threadPresence(thread, lastVisited(thread));
  const crew = captains
    .filter((captain) => captain.key !== chief.key)
    .map((captain): CrewMember => ({ captain, presence: presenceOf(captain) }))
    .filter(({ presence }) => presence !== "idle")
    .toSorted((a, b) => URGENCY[a.presence] - URGENCY[b.presence]);
  return <Island chief={chief} presence={presenceOf(chief)} crew={crew} now={Date.parse(now)} />;
}

function Island(props: {
  readonly chief: Captain;
  readonly presence: CaptainPresence;
  readonly crew: ReadonlyArray<CrewMember>;
  readonly now: number;
}) {
  const { chief, crew } = props;
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const pillRef = useRef<HTMLButtonElement>(null);
  const { words, doing } = useLatest(chief.thread);
  const line = islandLine(props.presence, crew, doing);
  const open = ({ thread }: Captain) => {
    setIsOpen(false);
    void navigate({
      to: "/$environmentId/$threadId",
      params: buildThreadRouteParams(scopeThreadRef(thread.environmentId, thread.id)),
    });
  };
  const rowClass =
    "flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-start outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/60";
  const face = (
    <PixelAvatar
      look={chief.look}
      mood={moodOf(line.presence, activityOf(chief.thread), props.now)}
      className="size-5.25"
    />
  );
  const lineClass = "min-w-0 flex-1 truncate text-start";
  return (
    <div className="relative z-30 shrink-0">
      {/* Keeps the closed pill's room in the title bar while the island grows over the page. */}
      <div aria-hidden className={cn(PILL_CLASS, "invisible")}>
        {face}
        {line.text ? <span className={cn(lineClass, "max-w-48")}>{line.text}</span> : null}
        <PresenceBadge presence={line.presence} />
      </div>
      <section
        aria-label={chief.thread.title}
        data-chief-island=""
        className={cn(
          "absolute end-0 top-0 overflow-hidden rounded-3xl bg-black text-white shadow-lg ring-1 ring-white/15 [-webkit-app-region:no-drag]",
          isOpen ? "w-88" : "w-max",
        )}
        // The title bar's own menu is about the open thread.
        onContextMenu={(event) => event.stopPropagation()}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setIsOpen(false);
        }}
        onKeyDown={(event) => {
          if (event.key !== "Escape" || !isOpen) return;
          event.stopPropagation();
          setIsOpen(false);
          pillRef.current?.focus();
        }}
      >
        <button
          ref={pillRef}
          type="button"
          aria-expanded={isOpen}
          aria-label={line.text ? `${chief.thread.title}: ${line.text}` : chief.thread.title}
          onClick={(event) => {
            // Safari does not focus a clicked button, and losing focus is what closes the island.
            event.currentTarget.focus();
            setIsOpen(!isOpen);
          }}
          className={cn(
            PILL_CLASS,
            "w-full cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/60",
          )}
        >
          {face}
          {isOpen || line.text ? (
            <span className={cn(lineClass, !isOpen && "max-w-48")} dir="auto">
              {isOpen ? chief.thread.title : line.text}
            </span>
          ) : null}
          <PresenceBadge presence={line.presence} />
        </button>
        <div
          data-chief-island-details=""
          inert={!isOpen}
          className={cn("grid", isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}
        >
          {/* Takes no width of its own, so the closed pill stays as wide as its line. */}
          <div className="min-h-0 w-0 min-w-full overflow-hidden">
            <div className="w-88 px-2 pb-2">
              <button type="button" className={rowClass} onClick={() => open(chief)}>
                <span className="line-clamp-3 min-w-0 flex-1 text-sm text-white/80" dir="auto">
                  {(props.presence === "working" ? doing : null) ??
                    words ??
                    "Ready. Open it to give it something to do."}
                </span>
                <span className="shrink-0 rounded-full bg-white/15 px-2.5 py-1 font-medium text-xs">
                  Open
                </span>
              </button>
              {crew.length > 0 ? (
                <ul className="mt-1 border-white/10 border-t pt-1">
                  {crew.slice(0, SHOWN_CREW).map(({ captain, presence }) => (
                    <li key={threadKeyOf(captain.thread)}>
                      <button type="button" className={rowClass} onClick={() => open(captain)}>
                        <PixelAvatar look={captain.look} className="size-5.25" />
                        <span className="min-w-0 flex-1 truncate text-sm" dir="auto">
                          {captain.thread.title}
                        </span>
                        <PresenceBadge presence={presence} />
                      </button>
                    </li>
                  ))}
                  {crew.length > SHOWN_CREW ? (
                    <li className="px-2 py-1 text-white/60 text-xs">
                      {crew.length - SHOWN_CREW} more
                    </li>
                  ) : null}
                </ul>
              ) : null}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
