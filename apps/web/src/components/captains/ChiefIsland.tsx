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
import * as Schema from "effect/Schema";
import { Atom } from "effect/reactivity";
import { type ReactNode, useRef, useState } from "react";

import {
  ChevronUpIcon,
  CodeIcon,
  DecisionIcon,
  type LucideIcon,
  MessageSquareIcon,
  MessageSquareWarningIcon,
  QueueIcon,
  SearchIcon,
} from "~/classicIcons";
import { readComposerDraftPrompt, useComposerDraftStore } from "../../composerDraftStore";
import { useLocalStorage } from "../../hooks/useLocalStorage";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import { useNowMinute } from "../../hooks/useNowMinute";
import { useInterfaceLook } from "../../interfaceLook";
import { useOwnerWindow } from "../../lib/ownerWindow";
import { cn } from "../../lib/utils";
import { useQuietThreadShells } from "../../state/entities";
import { useEnvironmentScope } from "../../state/session";
import { environmentThreadDetails, threadEnvironment } from "../../state/threads";
import { useAtomCommand } from "../../state/use-atom-command";
import { buildThreadRouteParams, resolveThreadRouteRef } from "../../threadRoutes";
import { PullRequestGlyph } from "../pullRequest/pullRequestIcons";
import { toastManager } from "../ui/toast";
import { useLastVisited } from "./CaptainSidebar";
import { type Captain, chiefOf, partitionSidebar, threadPresence } from "./captains.logic";
import {
  answerOf,
  clickableQuestion,
  type Decision,
  decisionsIn,
  fitsInPill,
  type IslandState,
  islandState,
  type IslandThread,
  markedParts,
  openPullRequest,
  searchDecisions,
} from "./island.logic";
import { PixelAvatar } from "./PixelAvatar";

type Thread = EnvironmentThreadShell;

const SHOWN_DECISIONS = 4;
/** A question can appear right under the pointer. A click this soon was meant for something else. */
const MISCLICK_MS = 500;
const FOCUS_CLASS =
  "outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";
/** Rows reach almost to the island's edge, and their text starts where the headings' text does. */
const ROW_CLASS = cn(
  "mx-1.5 flex w-[calc(100%-0.75rem)] cursor-pointer items-center gap-3 rounded-lg ps-8.5 pe-2.5 text-start text-sm hover:bg-foreground/5",
  FOCUS_CLASS,
);

const STATES: ReadonlyArray<{
  readonly state: IslandState;
  readonly icon: LucideIcon;
  readonly title: string;
  readonly words: (count: number) => string;
}> = [
  {
    state: "needs",
    icon: MessageSquareWarningIcon,
    title: "Needs you",
    words: (count) => (count === 1 ? "needs you" : "need you"),
  },
  { state: "working", icon: CodeIcon, title: "Working", words: () => "working" },
  {
    state: "review",
    icon: PullRequestGlyph.pullRequest,
    title: "In review",
    words: () => "in review",
  },
  { state: "queued", icon: QueueIcon, title: "Queued", words: () => "queued" },
  {
    state: "replied",
    icon: MessageSquareIcon,
    title: "New replies",
    words: (count) => (count === 1 ? "new reply" : "new replies"),
  },
];

const refOf = (thread: Thread) => scopeThreadRef(thread.environmentId, thread.id);
const keyOf = (thread: Thread) => scopedThreadKey(refOf(thread));

/** The loaded history of several threads, by their keys as JSON. */
const structuresAtom = Atom.family((keys: string) =>
  Atom.make((get) =>
    (JSON.parse(keys) as ReadonlyArray<string>).flatMap((key) => {
      const ref = parseScopedThreadKey(key);
      const loaded = ref && get(environmentThreadDetails.quietThreadAtom(ref));
      return loaded ? [{ key, structure: loaded.projection }] : [];
    }),
  ).pipe(Atom.withLabel("web-chief-island-structures")),
);

/** What the captains are up to, over the top of the main window's chat. A phone has no room for it. */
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
  const threads = captains.flatMap((captain) =>
    [captain.thread, ...captain.workers].flatMap((thread): IslandThread[] => {
      const state = islandState(thread, threadPresence(thread, lastVisited(thread)));
      if (state === null) return [];
      return [{ thread, state, captain: thread === captain.thread ? null : captain.thread.title }];
    }),
  );
  return (
    <Island
      chief={chief}
      captains={captains}
      threads={threads}
      openThreadId={routeRef?.threadId ?? null}
    />
  );
}

type Structures = ReadonlyArray<{
  readonly key: string;
  readonly structure: Parameters<typeof decisionsIn>[1];
}>;

/** The first captain with a question for the user, and the way to answer it from here. */
function useQuestion(asking: Captain | null, structures: Structures, chief: Captain) {
  const canAnswer = useEnvironmentScope(
    (asking ?? chief).thread.environmentId,
    AuthOrchestrationOperateScope,
  );
  const respond = useAtomCommand(threadEnvironment.respondToUserInput, { reportFailure: false });
  const [answeredId, setAnsweredId] = useState<RuntimeRequestId | null>(null);
  if (asking === null) return null;
  const { thread } = asking;
  const loaded = structures.find(({ key }) => key === keyOf(thread));
  const request = loaded && derivePendingThreadRequests(loaded.structure).userInputs[0];
  if (!request || request.requestId === answeredId) return null;
  const answer = async (answers: Record<string, string>) => {
    // Hidden at once, and back with a notice if the answer does not arrive.
    setAnsweredId(request.requestId);
    const result = await respond({
      environmentId: thread.environmentId,
      input: { threadId: thread.id, requestId: request.requestId, answers },
    });
    if (result._tag !== "Failure") return;
    setAnsweredId(null);
    if (isAtomCommandInterrupted(result)) return;
    toastManager.add({
      type: "error",
      title: `Your answer to ${thread.title} was not sent`,
      description: "Try again, or answer in its chat.",
    });
  };
  return {
    thread,
    id: request.requestId,
    text: request.questions[0]?.question ?? "",
    clickable: canAnswer ? clickableQuestion(request) : null,
    answer: (answers: Record<string, string>) => void answer(answers),
  };
}
type AskedQuestion = NonNullable<ReturnType<typeof useQuestion>>;

function Answers({ asked }: { readonly asked: AskedQuestion }) {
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
        "h-7 shrink-0 cursor-pointer rounded-full px-3 font-medium text-sm transition-colors",
        index === 0
          ? "bg-foreground text-background hover:bg-foreground/85"
          : "bg-foreground/8 text-foreground hover:bg-foreground/14",
        FOCUS_CLASS,
      )}
    >
      {option.label}
    </button>
  ));
}

function Count(props: {
  readonly icon: LucideIcon;
  readonly tone?: string | undefined;
  readonly count: number;
  readonly words: string;
}) {
  return (
    <span className="flex shrink-0 items-center gap-2.5">
      <props.icon aria-hidden className={cn("size-3.5", props.tone)} />
      <span>
        <span className="font-medium text-foreground tabular-nums">{props.count}</span>{" "}
        {props.words}
      </span>
    </span>
  );
}

function Island(props: {
  readonly chief: Captain;
  readonly captains: ReadonlyArray<Captain>;
  readonly threads: ReadonlyArray<IslandThread>;
  readonly openThreadId: string | null;
}) {
  const { chief, captains } = props;
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  // The sheet stays until the island has closed over it.
  const [hasSheet, setHasSheet] = useState(false);
  const [seenAt, setSeenAt] = useLocalStorage("t3code:chief-island:seen:v1", 0, Schema.Finite);
  const pillRef = useRef<HTMLButtonElement>(null);

  const structures = useAtomValue(
    structuresAtom(JSON.stringify(captains.map(({ thread }) => keyOf(thread)))),
  );
  const decisions = structures.flatMap(({ key, structure }): Decision[] => {
    const captain = captains.find(({ thread }) => keyOf(thread) === key);
    return captain ? decisionsIn(captain.thread, structure) : [];
  });
  const newDecisions = decisions.filter(({ decidedAt }) => decidedAt > seenAt).length;
  // The open chat shows its own question.
  const asking = captains.find(
    ({ thread }) => thread.hasPendingUserInput && thread.id !== props.openThreadId,
  );
  const asked = useQuestion(asking ?? null, structures, chief);
  const threads = props.threads.filter(({ thread }) => thread.id !== asked?.thread.id);
  const counts = STATES.flatMap(({ state, icon, words }) => {
    const count = threads.filter((entry) => entry.state === state).length;
    return count === 0 ? [] : [{ state, icon, count, words: words(count) }];
  });

  const open = (thread: Thread) => {
    setIsOpen(false);
    void navigate({
      to: "/$environmentId/$threadId",
      params: buildThreadRouteParams(refOf(thread)),
    });
  };
  const toggle = () => {
    if (!isOpen) {
      setHasSheet(true);
      setSeenAt(Date.now());
    }
    setIsOpen(!isOpen);
  };

  const asksHere = asked !== null && !isOpen;
  const showsDecisions = !isOpen && newDecisions > 0;
  const summary = asked
    ? `${asked.thread.title} asks: ${asked.text}`
    : [
        ...counts.map(({ count, words }) => `${count} ${words}`),
        ...(showsDecisions ? [`${newDecisions} new decisions`] : []),
      ].join(", ");
  const line = asksHere ? (
    <>
      <MessageSquareWarningIcon aria-hidden className="size-3.5 shrink-0 text-warning" />
      <span className="min-w-0 truncate text-foreground" dir="auto">
        {asked.text}
      </span>
    </>
  ) : counts.length === 0 && !showsDecisions ? (
    <>
      <PixelAvatar look={chief.look} className="-mx-1 size-5.25" />
      <span>All quiet</span>
    </>
  ) : (
    <>
      {counts.map(({ state, icon, count, words }) => (
        <Count
          key={state}
          icon={icon}
          tone={state === "needs" ? "text-warning" : undefined}
          count={count}
          words={words}
        />
      ))}
      {showsDecisions ? (
        <Count
          icon={DecisionIcon}
          tone="text-info"
          count={newDecisions}
          words={newDecisions === 1 ? "new decision" : "new decisions"}
        />
      ) : null}
    </>
  );

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-30 pt-2">
      <div className="chat-composer-lane w-full">
        <div className="@container mx-auto w-full max-w-(--chat-content-max-width)">
          <section
            aria-label={chief.thread.title}
            data-chief-island={isOpen ? "open" : "closed"}
            className="pointer-events-auto mx-auto max-w-full overflow-hidden rounded-3xl border text-muted-foreground text-sm shadow-composer dark:shadow-none"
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
              if (event.target === event.currentTarget && !isOpen) setHasSheet(false);
            }}
          >
            <div className="flex h-9 items-center">
              <button
                ref={pillRef}
                type="button"
                aria-expanded={isOpen}
                aria-label={summary ? `${chief.thread.title}: ${summary}` : chief.thread.title}
                onClick={(event) => {
                  // Safari does not focus a clicked button, and losing focus closes the island.
                  event.currentTarget.focus();
                  toggle();
                }}
                className={cn(
                  "flex h-full min-w-0 flex-1 cursor-pointer items-center rounded-3xl px-4",
                  FOCUS_CLASS,
                )}
              >
                <span
                  key={asksHere ? asked.id : "counts"}
                  data-island-line=""
                  className={cn("flex min-w-0 items-center", asksHere ? "gap-2.5" : "gap-5")}
                >
                  {line}
                </span>
                {isOpen ? (
                  <ChevronUpIcon aria-hidden data-island-line="" className="ms-auto size-3.5" />
                ) : null}
              </button>
              {asksHere && asked.clickable && fitsInPill(asked.clickable) ? (
                <span
                  key={asked.id}
                  data-island-line=""
                  className="flex shrink-0 items-center gap-1.5 ps-2 pe-1 @max-lg:hidden"
                >
                  <Answers asked={asked} />
                </span>
              ) : null}
            </div>
            <div data-island-body="" inert={!isOpen}>
              {/* Takes no width of its own, so the closed pill stays as wide as its line. */}
              <div className="min-h-0 w-0 min-w-full overflow-hidden">
                {hasSheet ? (
                  <div
                    data-island-sheet=""
                    className="max-h-[min(27rem,60vh)] overflow-y-auto overscroll-contain pb-5"
                  >
                    {asked ? <Asked asked={asked} onOpen={open} /> : null}
                    {decisions.length > 0 ? (
                      <Decisions decisions={decisions} onOpen={open} />
                    ) : null}
                    {STATES.map(({ state, icon, title }) => (
                      <Threads
                        key={state}
                        icon={icon}
                        tone={state === "needs" ? "text-warning" : undefined}
                        title={title}
                        threads={threads.filter((entry) => entry.state === state)}
                        onOpen={open}
                      />
                    ))}
                    {!asked && decisions.length === 0 && threads.length === 0 ? (
                      <p className="px-4 pt-1 pb-2">
                        Nothing is running. Work, questions and decisions show up here.
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

/** One part of the opened island. Every part but the first starts with a line. */
function Part(props: {
  readonly icon: LucideIcon;
  readonly tone?: string | undefined;
  readonly title: string;
  readonly aside?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <div className="group/part">
      <div className="mx-4 my-2.5 h-px bg-border/60 group-first/part:hidden" />
      <div className="flex h-9 items-center gap-2.5 px-4">
        <props.icon aria-hidden className={cn("size-3.5 shrink-0", props.tone)} />
        <h3 className="min-w-0 flex-1 truncate text-sm">{props.title}</h3>
        {props.aside}
      </div>
      {props.children}
    </div>
  );
}

function Asked(props: {
  readonly asked: AskedQuestion;
  readonly onOpen: (thread: Thread) => void;
}) {
  const { asked, onOpen } = props;
  const question = asked.clickable;
  const explained = question?.options.filter(({ label, description }) => label !== description);
  return (
    <Part
      icon={MessageSquareWarningIcon}
      tone="text-warning"
      title={`${asked.thread.title} asks`}
      aside={
        <button
          type="button"
          onClick={() => onOpen(asked.thread)}
          className={cn("cursor-pointer rounded-sm hover:text-foreground", FOCUS_CLASS)}
        >
          Open chat
        </button>
      }
    >
      <div className="ps-10 pe-4 pb-1.5">
        <p className="font-medium text-foreground" dir="auto">
          {asked.text}
        </p>
        {explained?.map(({ label, description }) => (
          <p key={label} className="mt-1" dir="auto">
            <span className="text-foreground">{label}:</span> {description}
          </p>
        ))}
        {question ? (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <Answers key={asked.id} asked={asked} />
          </div>
        ) : (
          <p className="mt-1">This one needs more than a click. Answer it in the chat.</p>
        )}
      </div>
    </Part>
  );
}

function Threads(props: {
  readonly icon: LucideIcon;
  readonly tone: string | undefined;
  readonly title: string;
  readonly threads: ReadonlyArray<IslandThread>;
  readonly onOpen: (thread: Thread) => void;
}) {
  if (props.threads.length === 0) return null;
  return (
    <Part icon={props.icon} tone={props.tone} title={props.title}>
      <ul>
        {props.threads.map(({ thread, captain }) => {
          const pullRequest = openPullRequest(thread);
          return (
            <li key={keyOf(thread)}>
              <button
                type="button"
                className={cn(ROW_CLASS, "h-9")}
                onClick={() => props.onOpen(thread)}
              >
                <span className="min-w-0 flex-1 truncate text-foreground" dir="auto">
                  {thread.title}
                </span>
                <span className="max-w-40 shrink-0 truncate tabular-nums">
                  {pullRequest ? `#${pullRequest.number}` : captain}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Part>
  );
}

function Marked(props: { readonly text: string; readonly query: string }) {
  return markedParts(props.text, props.query).map(({ at, text, isMatch }) =>
    isMatch ? (
      <mark key={at} className="rounded-sm bg-foreground/20 text-inherit">
        {text}
      </mark>
    ) : (
      <span key={at}>{text}</span>
    ),
  );
}

function Decisions(props: {
  readonly decisions: ReadonlyArray<Decision>;
  readonly onOpen: (thread: Thread) => void;
}) {
  const { decisions, onOpen } = props;
  const [query, setQuery] = useState("");
  const [showsAll, setShowsAll] = useState(false);
  const found = searchDecisions(decisions, query);
  const shown = showsAll || query !== "" ? found : found.slice(0, SHOWN_DECISIONS);
  const change = ({ thread, question, answer }: Decision) => {
    const ref = refOf(thread);
    // A message the user already started there stays as it is.
    if (!readComposerDraftPrompt(ref)?.trim()) {
      const prompt = `I want to change a decision. You asked "${question}" and I said "${answer}". Now I want: `;
      useComposerDraftStore.getState().setPrompt(ref, prompt);
    }
    onOpen(thread);
  };
  return (
    <Part
      icon={DecisionIcon}
      title="Decisions"
      aside={
        <label className="flex h-7 w-52 items-center gap-2 rounded-lg bg-foreground/6 px-2.5 focus-within:bg-foreground/10 focus-within:ring-1 focus-within:ring-foreground/20 focus-within:ring-inset">
          <SearchIcon aria-hidden className="size-3.5 shrink-0" />
          <input
            type="search"
            aria-label="Search decisions"
            placeholder={`Search ${decisions.length} ${decisions.length === 1 ? "decision" : "decisions"}`}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
          />
        </label>
      }
    >
      <ul>
        {shown.map((decision) => (
          <li key={decision.key} className="group/decision relative">
            <button
              type="button"
              className={cn(ROW_CLASS, "py-2 group-hover/decision:bg-foreground/5")}
              onClick={() => onOpen(decision.thread)}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-foreground" dir="auto">
                  <Marked text={decision.answer} query={query} />
                </span>
                <span className="mt-0.5 block truncate" dir="auto">
                  <Marked text={decision.question} query={query} />
                </span>
              </span>
              {/* Room for the button over the row's end. */}
              <span className="w-12 shrink-0" />
            </button>
            <button
              type="button"
              aria-label={`Change: ${decision.answer}`}
              onClick={() => change(decision)}
              className={cn(
                "absolute end-4 top-2 cursor-pointer rounded-sm opacity-0 transition-opacity hover:text-foreground focus-visible:opacity-100 group-hover/decision:opacity-100 any-pointer-coarse:opacity-100",
                FOCUS_CLASS,
              )}
            >
              Change
            </button>
          </li>
        ))}
      </ul>
      {found.length === 0 ? <p className="px-10 py-2">No decision matches.</p> : null}
      {found.length > shown.length ? (
        <button type="button" className={cn(ROW_CLASS, "h-9")} onClick={() => setShowsAll(true)}>
          Show all {found.length}
        </button>
      ) : null}
    </Part>
  );
}
