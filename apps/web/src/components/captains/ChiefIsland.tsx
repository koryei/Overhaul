import { useAtomValue } from "@effect/atom-react";
import {
  parseScopedThreadKey,
  scopedThreadKey,
  scopeThreadRef,
} from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { isAtomCommandInterrupted } from "@t3tools/client-runtime/state/runtime";
import { derivePendingThreadRequests } from "@t3tools/client-runtime/state/thread-requests";
import { AuthOrchestrationOperateScope, type RuntimeRequestId } from "@t3tools/contracts";
import { useNavigate, useParams } from "@tanstack/react-router";
import { Atom } from "effect/reactivity";
import { type ReactNode, useRef, useState } from "react";

import { ChevronUpIcon, SearchIcon } from "~/classicIcons";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import { useNowMinute } from "../../hooks/useNowMinute";
import { useInterfaceLook } from "../../interfaceLook";
import { useOwnerWindow } from "../../lib/ownerWindow";
import { cn } from "../../lib/utils";
import { useQuietThreadProjection, useQuietThreadShells } from "../../state/entities";
import { useEnvironmentScope } from "../../state/session";
import { environmentThreadDetails, threadEnvironment } from "../../state/threads";
import { useAtomCommand } from "../../state/use-atom-command";
import { buildThreadRouteParams, resolveThreadRouteRef } from "../../threadRoutes";
import { moodOf, PresenceBadge, useLatest } from "./CaptainCard";
import { useLastVisited } from "./CaptainSidebar";
import {
  activityOf,
  type Captain,
  chiefOf,
  partitionSidebar,
  threadKeyOf,
  threadPresence,
  urgentPresence,
} from "./captains.logic";
import {
  answerOf,
  clickableQuestion,
  type Decision,
  decisionsIn,
  fitsInPill,
  GROUPS,
  islandCounts,
  type IslandThread,
  searchDecisions,
} from "./island.logic";
import { PixelAvatar } from "./PixelAvatar";
import { toastManager } from "../ui/toast";

type Thread = EnvironmentThreadShell;

const SHOWN_DECISIONS = 4;
/** A question can appear right under the pointer. A click this soon was meant for something else. */
const MISCLICK_MS = 500;
const PILL_CLASS = "flex h-8 items-center gap-2.5 rounded-3xl ps-2 pe-3 text-sm";
const FOCUS_CLASS =
  "outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/60";
const ROW_CLASS = cn(
  "flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-start hover:bg-white/10",
  FOCUS_CLASS,
);
const refOf = (thread: Thread) => scopeThreadRef(thread.environmentId, thread.id);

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
  const ordered = [chief, ...captains.filter((captain) => captain !== chief)];
  const threads = ordered.flatMap((captain) =>
    [captain.thread, ...captain.workers].map((thread): IslandThread => ({
      thread,
      look: thread === captain.thread ? captain.look : null,
      presence: threadPresence(thread, lastVisited(thread)),
    })),
  );
  return <Island chief={chief} captains={ordered} threads={threads} now={Date.parse(now)} />;
}

/** The first captain with a question for the user, and the way to answer it from here. */
function useQuestion(captains: ReadonlyArray<Captain>) {
  const asking = captains.find(({ thread }) => thread.hasPendingUserInput) ?? null;
  const ref = asking && refOf(asking.thread);
  const structure = useQuietThreadProjection(ref)?.projection ?? null;
  const canAnswer = useEnvironmentScope(
    (asking ?? captains[0]!).thread.environmentId,
    AuthOrchestrationOperateScope,
  );
  const respond = useAtomCommand(threadEnvironment.respondToUserInput, { reportFailure: false });
  const [answeredId, setAnsweredId] = useState<RuntimeRequestId | null>(null);
  const request = structure && derivePendingThreadRequests(structure).userInputs[0];
  if (!asking || !ref || !request || request.requestId === answeredId) return null;
  const answer = async (answers: Record<string, string>) => {
    // Hidden at once, and back with a notice if the answer does not arrive.
    setAnsweredId(request.requestId);
    const result = await respond({
      environmentId: ref.environmentId,
      input: { threadId: ref.threadId, requestId: request.requestId, answers },
    });
    if (result._tag !== "Failure") return;
    setAnsweredId(null);
    if (isAtomCommandInterrupted(result)) return;
    toastManager.add({
      type: "error",
      title: `Your answer to ${asking.thread.title} was not sent`,
      description: "Try again, or answer in its chat.",
    });
  };
  return {
    captain: asking,
    id: request.requestId,
    text: request.questions[0]?.question ?? "",
    clickable: canAnswer ? clickableQuestion(request) : null,
    answer: (answers: Record<string, string>) => void answer(answers),
  };
}
type AskedQuestion = NonNullable<ReturnType<typeof useQuestion>>;

function Answers(props: { readonly asked: AskedQuestion; readonly isInPill: boolean }) {
  const { asked, isInPill } = props;
  const [shownAt] = useState(() => performance.now());
  const question = asked.clickable;
  if (question === null) return null;
  return question.options.map((option, index) => (
    <button
      key={option.value ?? option.label}
      type="button"
      onClick={(event) => {
        if (event.timeStamp - shownAt < MISCLICK_MS) return;
        asked.answer(answerOf(question, option));
      }}
      className={cn(
        "cursor-pointer font-medium text-xs",
        isInPill ? "shrink-0 rounded-full px-2.5 py-1" : "w-full rounded-lg px-3 py-2 text-start",
        index === 0
          ? "bg-white text-black hover:bg-white/85"
          : "bg-white/15 text-white hover:bg-white/25",
        FOCUS_CLASS,
        index === 0 && "focus-visible:ring-black/50",
      )}
    >
      {option.label}
      {!isInPill && option.description !== option.label ? (
        <span className="block font-normal opacity-70">{option.description}</span>
      ) : null}
    </button>
  ));
}

function Island(props: {
  readonly chief: Captain;
  readonly captains: ReadonlyArray<Captain>;
  readonly threads: ReadonlyArray<IslandThread>;
  readonly now: number;
}) {
  const { chief, threads } = props;
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  // The details stay until the island has closed over them.
  const [showsDetails, setShowsDetails] = useState(false);
  const pillRef = useRef<HTMLButtonElement>(null);
  const isWide = useMediaQuery("lg");
  const asked = useQuestion(props.captains);
  const counts = islandCounts(threads);
  const presence = urgentPresence(threads.map((entry) => entry.presence));
  const answersInPill =
    !isOpen && isWide && asked?.clickable != null && fitsInPill(asked.clickable) ? asked : null;
  const open = (thread: Thread) => {
    setIsOpen(false);
    void navigate({
      to: "/$environmentId/$threadId",
      params: buildThreadRouteParams(refOf(thread)),
    });
  };

  const look = asked && !isOpen ? asked.captain.look : chief.look;
  const line =
    asked && !isOpen ? (
      <span className="max-w-64 min-w-0 truncate" dir="auto">
        {asked.text}
      </span>
    ) : (
      counts.map((count) => (
        <span key={count.presence} className="flex min-w-0 items-center gap-1.5">
          <PresenceBadge presence={count.presence} />
          <span className="max-w-40 truncate text-white/85" dir="auto">
            {count.text}
          </span>
        </span>
      ))
    );
  const face = (
    <PixelAvatar
      look={look}
      mood={moodOf(presence, activityOf(chief.thread), props.now)}
      className="size-5.25"
    />
  );
  const isQuiet = !asked && counts.length === 0;
  const pillClass = cn(PILL_CLASS, isQuiet && !isOpen && "pe-2");
  const answers = answersInPill ? (
    <span className="flex shrink-0 items-center gap-1 pe-1">
      <Answers key={answersInPill.id} asked={answersInPill} isInPill />
    </span>
  ) : null;
  const summary = asked
    ? `${asked.captain.thread.title} asks: ${asked.text}`
    : counts.map((count) => count.text).join(", ");

  return (
    <div className="relative z-30 shrink-0">
      {/* Keeps the closed pill's room in the title bar while the island grows over the page. */}
      <div aria-hidden inert className="invisible flex items-center">
        <div className={pillClass}>
          {face}
          {line}
        </div>
        {answers}
      </div>
      <section
        aria-label={chief.thread.title}
        data-chief-island=""
        className={cn(
          "absolute end-0 top-0 overflow-hidden rounded-3xl bg-black text-white shadow-lg ring-1 ring-white/15 [-webkit-app-region:no-drag]",
          isOpen ? "w-112" : "w-max",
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
        onTransitionEnd={(event) => {
          if (event.target === event.currentTarget && !isOpen) setShowsDetails(false);
        }}
      >
        <div className="flex items-center">
          <button
            ref={pillRef}
            type="button"
            aria-expanded={isOpen}
            aria-label={summary ? `${chief.thread.title}: ${summary}` : chief.thread.title}
            onClick={(event) => {
              // Safari does not focus a clicked button, and losing focus closes the island.
              event.currentTarget.focus();
              setShowsDetails(true);
              setIsOpen(!isOpen);
            }}
            className={cn(pillClass, "min-w-0 flex-1 cursor-pointer", FOCUS_CLASS)}
          >
            {face}
            {isOpen && counts.length === 0 ? (
              <span className="text-white/85">All quiet</span>
            ) : (
              line
            )}
            {isOpen ? <ChevronUpIcon className="ms-auto size-3.5 text-white/60" /> : null}
          </button>
          {answers}
        </div>
        <div
          data-chief-island-details=""
          inert={!isOpen}
          className={cn("grid", isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}
        >
          {/* Takes no width of its own, so the closed pill stays as wide as its line. */}
          <div className="min-h-0 w-0 min-w-full overflow-hidden">
            {showsDetails ? (
              <div className="max-h-[min(30rem,70vh)] w-112 overflow-y-auto overscroll-contain px-2 pb-2">
                <Details
                  chief={chief}
                  captains={props.captains}
                  threads={threads}
                  asked={asked}
                  onOpen={open}
                />
              </div>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
}

function Part(props: {
  readonly title: string;
  readonly aside?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <div className="border-white/10 border-t py-1.5">
      <div className="flex h-7 items-center justify-between gap-3 px-2">
        <h3 className="font-medium text-white/60 text-xs">{props.title}</h3>
        {props.aside}
      </div>
      {props.children}
    </div>
  );
}

function Details(props: {
  readonly chief: Captain;
  readonly captains: ReadonlyArray<Captain>;
  readonly threads: ReadonlyArray<IslandThread>;
  readonly asked: AskedQuestion | null;
  readonly onOpen: (thread: Thread) => void;
}) {
  const { chief, asked, onOpen } = props;
  const { words, doing } = useLatest(chief.thread);
  const chiefWorks = props.threads.some(
    ({ thread, presence }) => thread === chief.thread && presence === "working",
  );
  return (
    <>
      {asked ? (
        <div className="mb-2 rounded-xl bg-white/10 p-3">
          <button
            type="button"
            className={cn(
              "cursor-pointer rounded-sm text-white/60 text-xs hover:text-white",
              FOCUS_CLASS,
            )}
            onClick={() => onOpen(asked.captain.thread)}
          >
            {asked.captain.thread.title} asks
          </button>
          <p className="mt-1 text-sm" dir="auto">
            {asked.text}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {asked.clickable ? (
              <Answers key={asked.id} asked={asked} isInPill={false} />
            ) : (
              <button
                type="button"
                className={cn(
                  "cursor-pointer rounded-full bg-white px-3 py-1.5 font-medium text-black text-xs hover:bg-white/85",
                  FOCUS_CLASS,
                )}
                onClick={() => onOpen(asked.captain.thread)}
              >
                Answer in chat
              </button>
            )}
          </div>
        </div>
      ) : null}
      <button
        type="button"
        className={cn(ROW_CLASS, "mb-1.5")}
        onClick={() => onOpen(chief.thread)}
      >
        <span className="line-clamp-3 min-w-0 flex-1 text-sm text-white/80" dir="auto">
          {(chiefWorks ? doing : null) ?? words ?? "Ready. Open it to give it something to do."}
        </span>
        <span className="shrink-0 rounded-full bg-white/15 px-2.5 py-1 font-medium text-xs">
          Open
        </span>
      </button>
      <Decisions captains={props.captains} onOpen={onOpen} />
      {GROUPS.map(({ presence, title }) => {
        const found = props.threads.filter((entry) => entry.presence === presence);
        if (found.length === 0) return null;
        return (
          <Part key={presence} title={title}>
            <ul>
              {found.map(({ thread, look }) => (
                <li key={threadKeyOf(thread)}>
                  <button type="button" className={ROW_CLASS} onClick={() => onOpen(thread)}>
                    <span className="flex w-5.25 shrink-0 justify-center">
                      {look ? <PixelAvatar look={look} className="size-5.25" /> : null}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm" dir="auto">
                      {thread.title}
                    </span>
                    <PresenceBadge presence={presence} />
                  </button>
                </li>
              ))}
            </ul>
          </Part>
        );
      })}
    </>
  );
}

/** The loaded history of several threads, by their keys as JSON. Read only while the island is open. */
const structuresAtom = Atom.family((keys: string) =>
  Atom.make((get) =>
    (JSON.parse(keys) as ReadonlyArray<string>).flatMap((key) => {
      const ref = parseScopedThreadKey(key);
      const loaded = ref && get(environmentThreadDetails.quietThreadAtom(ref));
      return loaded ? [{ key, structure: loaded.projection }] : [];
    }),
  ).pipe(Atom.withLabel("web-chief-island-structures")),
);

function Decisions(props: {
  readonly captains: ReadonlyArray<Captain>;
  readonly onOpen: (thread: Thread) => void;
}) {
  const [query, setQuery] = useState("");
  const [showsAll, setShowsAll] = useState(false);
  const byKey = new Map(
    props.captains.map(({ thread }) => [scopedThreadKey(refOf(thread)), thread] as const),
  );
  const structures = useAtomValue(structuresAtom(JSON.stringify([...byKey.keys()])));
  const decisions = structures.flatMap(({ key, structure }): Decision[] => {
    const thread = byKey.get(key);
    return thread ? decisionsIn(thread, structure) : [];
  });
  if (decisions.length === 0) return null;
  const found = searchDecisions(decisions, query);
  const shown = showsAll || query !== "" ? found : found.slice(0, SHOWN_DECISIONS);
  return (
    <Part
      title="Your decisions"
      aside={
        decisions.length > SHOWN_DECISIONS ? (
          <label className="flex h-6 w-44 items-center gap-1.5 rounded-md bg-white/10 px-2 text-xs focus-within:ring-1 focus-within:ring-inset focus-within:ring-white/60">
            <SearchIcon aria-hidden className="size-3 shrink-0 text-white/60" />
            <input
              type="search"
              aria-label="Search decisions"
              placeholder={`Search ${decisions.length} decisions`}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-white/50"
            />
          </label>
        ) : undefined
      }
    >
      <ul>
        {shown.map((decision) => (
          <li key={decision.key}>
            <button
              type="button"
              className={cn(ROW_CLASS, "flex-col items-start gap-0")}
              onClick={() => props.onOpen(decision.thread)}
            >
              <span className="w-full truncate font-medium text-sm" dir="auto">
                {decision.answer}
              </span>
              <span className="line-clamp-2 text-white/60 text-xs" dir="auto">
                {decision.question}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {found.length === 0 ? (
        <p className="px-2 py-1.5 text-white/60 text-xs">No decision matches.</p>
      ) : null}
      {found.length > shown.length ? (
        <button
          type="button"
          className={cn(ROW_CLASS, "text-white/60 text-xs")}
          onClick={() => setShowsAll(true)}
        >
          Show all {found.length}
        </button>
      ) : null}
    </Part>
  );
}
