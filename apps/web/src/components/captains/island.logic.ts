import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import type { ThreadStructure } from "@t3tools/client-runtime/state/shell";
import type { ThreadPendingUserInput } from "@t3tools/client-runtime/state/thread-requests";
import * as DateTime from "effect/DateTime";

import type { CaptainPresence } from "./captains.logic";

type Thread = EnvironmentThreadShell;

export type IslandState = "needs" | "working" | "review" | "queued" | "replied";

/** A captain, or a thread it launched, that has something going on. */
export interface IslandThread {
  readonly thread: Thread;
  /** Whose crew it is in. Null for a captain itself. */
  readonly captain: string | null;
  readonly state: IslandState;
}

export const openPullRequest = (thread: Thread) =>
  thread.pullRequests.findLast(({ snapshot }) => snapshot?.state === "open") ?? null;

/** Where a thread stands. Work that ended with an open pull request waits for a review. */
export function islandState(thread: Thread, presence: CaptainPresence): IslandState | null {
  if (presence === "attention") return "needs";
  if (thread.runtime?.status === "queued") return "queued";
  if (presence === "working") return "working";
  if (openPullRequest(thread)) return "review";
  return presence === "unread" ? "replied" : null;
}

type Question = ThreadPendingUserInput["questions"][number];

/** The question one click can answer: a single one, with one choice to make. */
export function clickableQuestion(request: ThreadPendingUserInput): Question | null {
  const [question] = request.questions;
  return question !== undefined &&
    request.questions.length === 1 &&
    request.responseCapability !== "not_resumable" &&
    !question.multiSelect &&
    question.options.length > 0
    ? question
    : null;
}

/** Whether the answers fit beside the question. Longer ones wait for the opened island. */
export const fitsInPill = (question: Question) =>
  question.options.length <= 3 && question.options.every(({ label }) => label.length <= 18);

export const answerOf = (question: Question, option: Question["options"][number]) => ({
  [question.id]: option.value ?? option.label,
});

export interface Decision {
  readonly key: string;
  readonly thread: Thread;
  readonly question: string;
  readonly answer: string;
  readonly decidedAt: number;
}

/** What the user decided in a thread: every question they answered. */
export function decisionsIn(
  thread: Thread,
  structure: Pick<ThreadStructure, "runtimeRequests" | "turnItems">,
): Decision[] {
  return structure.runtimeRequests.flatMap((request) => {
    if (request.kind !== "user_input" || request.status !== "resolved" || !request.answers)
      return [];
    const item = structure.turnItems.findLast(
      (candidate) => candidate.type === "user_input_request" && candidate.requestId === request.id,
    );
    if (item?.type !== "user_input_request") return [];
    return item.questions.flatMap((question): Decision[] => {
      const answer = [request.answers![question.id]]
        .flat()
        .filter((value) => typeof value === "string")
        .map((value) => question.options.find((option) => option.value === value)?.label ?? value)
        .join(", ")
        .trim();
      if (answer === "") return [];
      return [
        {
          key: `${thread.environmentId}:${request.id}:${question.id}`,
          thread,
          question: question.question,
          answer,
          decidedAt: DateTime.toEpochMillis(request.resolvedAt ?? request.createdAt),
        },
      ];
    });
  });
}

const wordsOf = (query: string) => query.toLowerCase().split(/\s+/u).filter(Boolean);

export function searchDecisions(decisions: ReadonlyArray<Decision>, query: string) {
  const words = wordsOf(query);
  return decisions
    .filter(({ question, answer }) => {
      const text = `${question} ${answer}`.toLowerCase();
      return words.every((word) => text.includes(word));
    })
    .toSorted((a, b) => b.decidedAt - a.decidedAt);
}

/** Splits a text at the searched words, so they can be marked. */
export function markedParts(text: string, query: string) {
  const words = wordsOf(query).map((word) => word.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&"));
  if (words.length === 0) return [{ at: 0, text, isMatch: false }];
  let at = 0;
  return text.split(new RegExp(`(${words.join("|")})`, "giu")).flatMap((part, index) => {
    const start = at;
    at += part.length;
    return part === "" ? [] : [{ at: start, text: part, isMatch: index % 2 === 1 }];
  });
}
