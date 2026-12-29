import * as Schema from "effect/Schema";

import type { SidebarOptions } from "./components/captains/sidebarOptions";
import { useLocalStorage, writeLocalStorageValue } from "./hooks/useLocalStorage";
import type { InterfaceLook } from "./interfaceLook";

const DONE_KEY = "t3code:look-setup-done:v1";

const setDone = (done: boolean) => writeLocalStorageValue(DONE_KEY, done, false, Schema.Boolean);

/** Whether this device's user chose how much to see, or skipped the question. */
export const useLookSetupDone = () => useLocalStorage(DONE_KEY, false, Schema.Boolean)[0];
export const finishLookSetup = () => setDone(true);
/** Asks again. What the user has now stays until they pick something. */
export const openLookSetup = () => setDone(false);

export type LookLevel = "simple" | "balanced" | "everything";

interface LevelChoices {
  readonly look: Pick<InterfaceLook, "pageLinks" | "threadTabs" | "chiefIsland">;
  readonly sidebar: Pick<
    SidebarOptions,
    "rows" | "captains" | "rowMachine" | "rowAgent" | "crews" | "hiddenViews"
  >;
}

/** Each level sets the same fields, so moving between them leaves nothing behind. */
export const LOOK_LEVELS: Readonly<Record<LookLevel, LevelChoices>> = {
  simple: {
    look: { pageLinks: "bottom", threadTabs: false, chiefIsland: false },
    sidebar: {
      rows: "line",
      captains: "list",
      rowMachine: false,
      rowAgent: false,
      crews: false,
      hiddenViews: ["inbox", "active", "calendar"],
    },
  },
  balanced: {
    look: { pageLinks: "left", threadTabs: true, chiefIsland: false },
    sidebar: {
      rows: "full",
      captains: "large",
      rowMachine: true,
      rowAgent: true,
      crews: false,
      hiddenViews: [],
    },
  },
  everything: {
    look: { pageLinks: "left", threadTabs: true, chiefIsland: true },
    sidebar: {
      rows: "full",
      captains: "large",
      rowMachine: true,
      rowAgent: true,
      crews: true,
      hiddenViews: [],
    },
  },
};
