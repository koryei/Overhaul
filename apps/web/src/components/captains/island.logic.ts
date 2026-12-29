import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import type { ThreadStructure } from "@t3tools/client-runtime/state/shell";
import type { ThreadPendingUserInput } from "@t3tools/client-runtime/state/thread-requests";
import * as DateTime from "effect/DateTime";

import type { CaptainLook, CaptainPresence } from "./captains.logic";

/** A captain, or a thread it launched, that has something going on. */
export interface IslandThread {
  readonly thread: EnvironmentThreadShell;
  /** The captain's face. Null for a thread of its crew. */
  readonly look: CaptainLook | null;
  readonly presence: CaptainPresence;
}

export const GROUPS = [
  { presence: "attention", title: "Needs you" },
  { presence: "working", title: "Working" },
  { presence: "unread", title: "New replies" },
] as const;

/** What the closed island says, the most urgent first. Empty while all is quiet. */
export function islandCounts(threads: ReadonlyArray<IslandThread>) {
  return GROUPS.flatMap(({ presence }) => {
    const found = threads.filter((entry) => entry.presence === presence);
    if (found.length === 0) return [];
    const text =
      presence === "attention"
        ? found.length === 1
          ? `${found[0]!.thread.title} needs you`
          : `${found.length} need you`
        : presence === "working"
          ? `${found.length} working`
          : `${found.length} new`;
    return [{ presence, text }];
  });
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

/** Whether the answers fit in the title bar. Longer ones wait for the opened island. */
export const fitsInPill = (question: Question) =>
  question.options.length <= 3 && question.options.every(({ label }) => label.length <= 18);

export const answerOf = (question: Question, option: Question["options"][number]) => ({
  [question.id]: option.value ?? option.label,
});

export interface Decision {
  readonly key: string;
  readonly thread: EnvironmentThreadShell;
  readonly question: string;
  readonly answer: string;
  readonly decidedAt: number;
}

/** What the user decided in a thread: every question they answered. */
export function decisionsIn(
  thread: EnvironmentThreadShell,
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

export function searchDecisions(decisions: ReadonlyArray<Decision>, query: string) {
  const words = query.toLowerCase().split(/\s+/u).filter(Boolean);
  return decisions
    .filter(({ question, answer }) => {
      const text = `${question} ${answer}`.toLowerCase();
      return words.every((word) => text.includes(word));
    })
    .toSorted((a, b) => b.decidedAt - a.decidedAt);
}
