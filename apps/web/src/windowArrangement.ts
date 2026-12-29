import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { EnvironmentId, ThreadId } from "@t3tools/contracts";
import * as Schema from "effect/Schema";

import { readLocalStorageValue, writeLocalStorageValue } from "./hooks/useLocalStorage";
import {
  type LoadChat,
  openThreadListWindow,
  openThreadPopout,
  type ThreadPopout,
  useThreadPopoutStore,
} from "./threadPopoutStore";

const STORAGE_KEY = "t3code:open-windows:v1";

const SavedWindow = Schema.Struct({
  /** Null for a window without a thread, or with one that was never sent. */
  thread: Schema.NullOr(Schema.Struct({ environmentId: EnvironmentId, threadId: ThreadId })),
  isListOpen: Schema.Boolean,
  left: Schema.Number,
  top: Schema.Number,
  width: Schema.Number,
  height: Schema.Number,
});
const SavedWindows = Schema.Array(SavedWindow);

// Quitting closes the windows one by one. The app is gone before this passes, so only a window
// the user closed is forgotten.
const SAVE_DELAY_MS = 1_000;

function describeWindow(popout: ThreadPopout): typeof SavedWindow.Type {
  const { threadRef, draftId, window: view } = popout;
  return {
    thread:
      threadRef === null || draftId !== null
        ? null
        : { environmentId: threadRef.environmentId, threadId: threadRef.threadId },
    isListOpen: popout.isListOpen,
    left: view.screenX,
    top: view.screenY,
    width: view.outerWidth,
    height: view.outerHeight,
  };
}

function saveWindows(): void {
  const open = useThreadPopoutStore.getState().popouts.filter(({ window: view }) => !view.closed);
  writeLocalStorageValue(STORAGE_KEY, open.map(describeWindow), [], SavedWindows);
}

/**
 * Opens the windows of the last session where they were, then remembers every change to them.
 * Returns a function that stops remembering, to call before the app closes the windows itself.
 */
export function startWindowArrangement(loadChat: LoadChat): () => void {
  let stopped = false;
  let timer: number | undefined;
  let unsubscribe = () => {};
  const watched = new WeakSet<Window>();

  const scheduleSave = () => {
    if (stopped) return;
    window.clearTimeout(timer);
    timer = window.setTimeout(saveWindows, SAVE_DELAY_MS);
  };
  // No event says that a window moved, but one that was dragged gets or loses focus around it.
  const watchWindows = () => {
    for (const { window: view } of useThreadPopoutStore.getState().popouts) {
      if (watched.has(view)) continue;
      watched.add(view);
      for (const event of ["focus", "blur", "resize"]) view.addEventListener(event, scheduleSave);
    }
  };

  const restore = async () => {
    const saved = readLocalStorageValue(STORAGE_KEY, [], SavedWindows);
    await Promise.all(
      saved.map(async ({ thread, isListOpen, ...bounds }) => {
        const options = { isListOpen, bounds };
        try {
          if (thread === null) await openThreadListWindow(loadChat, options);
          else {
            const threadRef = scopeThreadRef(thread.environmentId, thread.threadId);
            await openThreadPopout(threadRef, loadChat, options);
          }
        } catch (error) {
          // One window that fails to open must not keep the others closed.
          console.error("Could not reopen a window", error);
        }
      }),
    );
    if (stopped) return;
    if (saved.length > 0) void window.desktopBridge?.revealWindow();
    watchWindows();
    unsubscribe = useThreadPopoutStore.subscribe((next, previous) => {
      if (next.popouts === previous.popouts) return;
      watchWindows();
      scheduleSave();
    });
  };
  void restore();

  return () => {
    stopped = true;
    window.clearTimeout(timer);
    unsubscribe();
  };
}
