import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import * as DateTime from "effect/DateTime";
import { expect, it } from "vite-plus/test";

import { decisionsIn, searchDecisions } from "./island.logic";

const thread = { environmentId: "mac", id: "t" } as unknown as EnvironmentThreadShell;
const at = (hour: number) => DateTime.makeUnsafe(`2026-12-20T0${hour}:00:00.000Z`);
const request = (id: string, extra: object) => ({
  id,
  kind: "user_input",
  status: "resolved",
  createdAt: at(1),
  resolvedAt: at(2),
  ...extra,
});
const item = (requestId: string, question: string) => ({
  type: "user_input_request",
  requestId,
  questions: [{ id: "q", question, options: [{ label: "After the trial", value: "after" }] }],
});

it("lists only what the user answered, in the words they picked, newest first", () => {
  const structure = {
    runtimeRequests: [
      request("old", { answers: { q: "after" } }),
      request("typed", { answers: { q: "To the card" }, resolvedAt: at(3) }),
      request("open", { status: "pending", resolvedAt: null }),
      request("skipped", { answers: { q: "" } }),
    ],
    turnItems: [
      item("old", "When do we charge?"),
      item("typed", "Where do refunds go?"),
      item("open", "Which plan?"),
      item("skipped", "Which color?"),
    ],
  } as unknown as Parameters<typeof decisionsIn>[1];
  const decisions = decisionsIn(thread, structure);
  expect(searchDecisions(decisions, "").map(({ answer }) => answer)).toEqual([
    "To the card",
    "After the trial",
  ]);
  expect(searchDecisions(decisions, "TRIAL charge").map(({ question }) => question)).toEqual([
    "When do we charge?",
  ]);
});
