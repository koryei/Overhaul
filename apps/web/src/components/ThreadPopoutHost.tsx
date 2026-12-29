import { useAtomValue } from "@effect/atom-react";
import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import { threadKey } from "@t3tools/client-runtime/state/entities";
import type { KeybindingCommand, ScopedThreadRef } from "@t3tools/contracts";
import { type NavigateOptions, RouterContextProvider, useRouter } from "@tanstack/react-router";
import { T, useGT } from "gt-react";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { APP_DISPLAY_NAME } from "../branding";
import { type DraftId, useComposerDraftStore } from "../composerDraftStore";
import { ComposerHandleContext } from "../composerHandleContext";
import { isElectron } from "../env";
import { assistantCitationFromLocation } from "../lib/assistantCitationNavigation";
import { OwnerWindowContext } from "../lib/ownerWindow";
import { randomUUID } from "../lib/utils";
import { moveWorkspaceFocus, startWorkspaceFocusIn } from "../lib/workspaceFocus";
import { usePanelAnimationSettings } from "../panelAnimations";
import type { AppRouter } from "../router";
import {
  type CommandHandlers,
  registerCommands,
  runMainWindowCommand,
} from "../shortcuts/dispatcher";
import { useQuietThreadShell } from "../state/entities";
import { useEnvironmentShellStatus } from "../state/shell";
import { environmentThreadShells, useEnvironmentThread } from "../state/threads";
import {
  isThreadRoutePathname,
  isThreadRouteSnapshotAuthoritative,
  resolveThreadRouteRenderState,
  resolveThreadRouteTarget,
} from "../threadRoutes";
import {
  closeAllThreadPopouts,
  closeThreadPopout,
  revealThreadPopout,
  showThreadInPopout,
  showThreadPopoutCitation,
  threadPopoutsSupported,
  useThreadPopoutStore,
  type PopoutThread,
  type ThreadPopout,
} from "../threadPopoutStore";
import { startWindowArrangement } from "../windowArrangement";
import type { ChatComposerHandle } from "./chat/ChatComposer";
import { startReferenceDrag } from "./chat/referenceDrag";
import { ConfirmDialogHost } from "./ConfirmDialogHost";
import { NoThreadInWindow, WindowCommands, WindowThreadList } from "./ThreadListWindow";
import { Button } from "./ui/button";
import { Empty, EmptyContent, EmptyHeader, EmptyTitle } from "./ui/empty";
import { dispatchPreviewAction } from "./preview/previewActionBus";
import { PortalContainerContext } from "./ui/portal-container";
import { SharedTooltipProvider } from "./ui/shared-tooltip";
import { ThreadTabs, useShowsThreadTabs } from "./ThreadTabs";
import { WorkspacePageHeader } from "./WorkspacePageHeader";

/** The thread or draft a place in the app shows, or null for any other page. */
function popoutThreadAt(router: AppRouter, pathname: string): PopoutThread | null {
  const target = resolveThreadRouteTarget(router.getMatchedRoutes(pathname).routeParams);
  if (target === null) return null;
  if (target.kind === "server") return { threadRef: target.threadRef, draftId: null };
  const draft = useComposerDraftStore.getState().getDraftSession(target.draftId);
  return draft === null
    ? null
    : {
        threadRef: scopeThreadRef(draft.environmentId, draft.threadId),
        draftId: target.draftId,
      };
}

/**
 * The router as a pop-out's chat uses it. The app has one router, and its location is what the
 * main window shows, so a pop-out never follows it. Going somewhere from a pop-out is a request
 * to show that place: a thread in the window that has it, or else in this one, and any other page
 * in the main window, which comes to the front.
 */
function createPopoutRouter(router: AppRouter, popoutName: string): AppRouter {
  const navigate = (options: NavigateOptions) => {
    const location = router.buildLocation(options);
    const { popouts } = useThreadPopoutStore.getState();
    const target = popouts.find(
      ({ threadRef }) => threadRef !== null && isThreadRoutePathname(location.pathname, threadRef),
    );
    if (target?.threadRef) {
      revealThreadPopout(target.threadRef);
      return Promise.resolve();
    }
    const thread = popoutThreadAt(router, location.pathname);
    if (thread === null) {
      void window.desktopBridge?.revealWindow();
      return router.navigate(options);
    }
    showThreadInPopout(popoutName, thread);
    // The main window reads a quote from its URL. This window has none.
    const citation = assistantCitationFromLocation(location.href);
    if (citation) {
      showThreadPopoutCitation(thread.threadRef, { citation, activation: randomUUID() });
    }
    return Promise.resolve();
  };
  return Object.create(router, { navigate: { value: navigate } });
}

// The app-wide commands a pop-out has no place for. Their keys bring the main window forward.
// `WindowCommands` has the ones a pop-out runs itself.
const MAIN_WINDOW_COMMANDS = [
  "commandPalette.toggle",
  "filePicker.toggle",
  "projectSearch.toggle",
  "chat.newWithoutProject",
  "usage.open",
] as const satisfies ReadonlyArray<KeybindingCommand>;

/**
 * A pop-out window's own keys and focus: moving between its areas, and the app-wide commands,
 * which run in the main window. The chat registers its thread's commands itself.
 */
function startPopoutWindow(view: Window): () => void {
  const commands: CommandHandlers = {};
  for (const command of MAIN_WINDOW_COMMANDS) {
    commands[command] = (event) => {
      if (!runMainWindowCommand(command, event)) return false;
      void window.desktopBridge?.revealWindow();
    };
  }
  // The main window's handler acts on the thread of its route. This window's panel hears the
  // action instead, and checks what the user may do.
  commands["preview.toggle"] = (event) => {
    event.preventDefault();
    event.stopPropagation();
    dispatchPreviewAction("toggle-panel", view);
  };
  const moveFocus = (direction: 1 | -1) => (event: KeyboardEvent) => {
    if (event.isComposing) return false;
    event.preventDefault();
    event.stopPropagation();
    moveWorkspaceFocus(direction, undefined, view.document);
  };
  const stops = [
    startWorkspaceFocusIn(view.document),
    startReferenceDrag(view.document),
    registerCommands(commands, { view }),
    // Capture phase, so the key also leaves widgets that swallow keys, such as the terminal.
    registerCommands(
      { "workspace.focusNext": moveFocus(1), "workspace.focusPrevious": moveFocus(-1) },
      { view, capture: true },
    ),
  ];
  return () => {
    for (const stop of stops) stop();
  };
}

/** A thread that was sent. */
function PopoutThreadChat({
  popout,
  threadRef,
}: {
  readonly popout: ThreadPopout;
  readonly threadRef: ScopedThreadRef;
}) {
  const { ChatView } = popout;
  const shell = useQuietThreadShell(threadRef);
  const shellStatus = useEnvironmentShellStatus(threadRef.environmentId);
  // An archived or deleted thread leaves the shell, so its own detail says which it was.
  const unlistedDetail = useEnvironmentThread(
    shell === null ? threadRef.environmentId : null,
    shell === null ? threadRef.threadId : null,
  );
  // A thread that was just sent keeps its draft until the server lists it.
  const hasDraft = useComposerDraftStore((store) => store.getDraftThreadByRef(threadRef) !== null);
  const hidden = useAtomValue(environmentThreadShells.hiddenThreadKeysAtom).has(
    threadKey(threadRef),
  );
  // The thread route leaves a thread for the same reasons.
  const renderState = resolveThreadRouteRenderState({
    bootstrapComplete: isThreadRouteSnapshotAuthoritative(shellStatus),
    serverThreadExists: shell !== null,
    serverThreadDeleted: shell?.deletedAt != null,
    unlistedThreadDetail: unlistedDetail,
    draftThreadExists: hasDraft,
  });
  const gone = hidden || renderState === "missing";
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- takes the thread out of its native window once it is deleted, archived or hidden by a tag filter
  useEffect(() => {
    if (gone) closeThreadPopout(threadRef);
  }, [gone, threadRef]);

  if (gone) return null;
  // A window that reopens with the app waits for its machine, like the main window does.
  if (renderState === "loading" && shell === null) return <WorkspacePageHeader electron />;
  return (
    <>
      {/* React moves a title to the head of the document it is drawn in: the native window's name. */}
      <title>{shell?.title}</title>
      <ChatView
        key={popout.chatKey}
        environmentId={threadRef.environmentId}
        threadId={threadRef.threadId}
        routeKind="server"
      />
    </>
  );
}

/** A thread that was not sent yet. */
function PopoutDraftChat({
  popout,
  threadRef,
  draftId,
}: {
  readonly popout: ThreadPopout;
  readonly threadRef: ScopedThreadRef;
  readonly draftId: DraftId;
}) {
  const { ChatView, name } = popout;
  const gt = useGT();
  const draft = useComposerDraftStore((store) => store.getDraftSession(draftId));
  const sentAs = useComposerDraftStore((store) => store.getPromotedDraftRedirect(draftId));
  const environmentId = draft?.environmentId ?? sentAs?.environmentId ?? null;
  const threadId = draft?.threadId ?? sentAs?.threadId ?? null;
  const isDraft = draft !== null;
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- keeps the native window's entry on the draft's thread when it is sent, moved to another machine or discarded
  useEffect(() => {
    if (environmentId === null || threadId === null) {
      closeThreadPopout(threadRef);
      return;
    }
    showThreadInPopout(name, {
      threadRef: scopeThreadRef(environmentId, threadId),
      draftId: isDraft ? draftId : null,
    });
  }, [draftId, environmentId, isDraft, name, threadId, threadRef]);

  if (environmentId === null || threadId === null) return null;
  return (
    <>
      <title>{gt`New thread`}</title>
      {isDraft ? (
        <ChatView
          key={popout.chatKey}
          draftId={draftId}
          environmentId={environmentId}
          threadId={threadId}
          routeKind="draft"
        />
      ) : (
        <ChatView
          key={popout.chatKey}
          environmentId={environmentId}
          threadId={threadId}
          routeKind="server"
        />
      )}
    </>
  );
}

function PopoutContent({ popout }: { readonly popout: ThreadPopout }) {
  const { threadRef, draftId } = popout;
  if (threadRef === null) {
    return (
      <>
        <title>{APP_DISPLAY_NAME}</title>
        <NoThreadInWindow />
      </>
    );
  }
  return draftId === null ? (
    <PopoutThreadChat popout={popout} threadRef={threadRef} />
  ) : (
    <PopoutDraftChat popout={popout} threadRef={threadRef} draftId={draftId} />
  );
}

function ThreadPopoutWindow({ popout }: { readonly popout: ThreadPopout }) {
  const isListOpen = popout.isListOpen || popout.threadRef === null;
  const router = useRouter();
  const [popoutRouter] = useState(() => createPopoutRouter(router, popout.name));
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- starts the pop-out window's key scopes and area focus, and stops them when it closes
  useEffect(() => startPopoutWindow(popout.window), [popout.window]);
  const panelAnimations = usePanelAnimationSettings();
  const composerRef = useRef<ChatComposerHandle | null>(null);

  return createPortal(
    <div
      className="relative flex h-dvh min-h-0 bg-background text-foreground [[data-popout-window-buttons]_&]:[--workspace-controls-left:var(--desktop-window-controls-inset,90px)]"
      data-window-list={isListOpen ? "open" : "closed"}
      data-panel-animations={panelAnimations.active ? "true" : "false"}
      style={
        {
          "--panel-animation-duration": `${panelAnimations.durationMs}ms`,
          "--workspace-titlebar-content-left":
            "calc(var(--workspace-controls-left) + var(--workspace-titlebar-control-size) + var(--workspace-titlebar-control-gap))",
        } as CSSProperties
      }
    >
      <RouterContextProvider router={popoutRouter}>
        <OwnerWindowContext value={popout.window}>
          <PortalContainerContext value={popout.popups}>
            <ConfirmDialogHost />
            <SharedTooltipProvider>
              <ComposerHandleContext value={composerRef}>
                {isListOpen ? <WindowThreadList popout={popout} /> : null}
                <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                  <PopoutContent popout={popout} />
                </div>
                {/* After the chat: Electron lets a later title bar's drag area take this button's
                    clicks, whatever their z-index. */}
                <WindowCommands popout={popout} />
              </ComposerHandleContext>
            </SharedTooltipProvider>
          </PortalContainerContext>
        </OwnerWindowContext>
      </RouterContextProvider>
    </div>,
    popout.chat,
  );
}

/** Draws every other window of the app. */
export function ThreadPopoutHost() {
  const popouts = useThreadPopoutStore((state) => state.popouts);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- reopens the last session's native windows, and closes them when a route without the app shell, such as /connect, unmounts this host
  useEffect(() => {
    const stopArrangement = threadPopoutsSupported
      ? startWindowArrangement(() => import("./threadPopoutChat"))
      : null;
    return () => {
      // First, so the windows the app closes here open again next time.
      stopArrangement?.();
      closeAllThreadPopouts();
    };
  }, []);
  return popouts.map((popout) => <ThreadPopoutWindow key={popout.name} popout={popout} />);
}

/** What the main window shows for a thread that is open in its own window. */
export function PoppedOutThreadState({ threadRef }: { readonly threadRef: ScopedThreadRef }) {
  const showsTabs = useShowsThreadTabs();
  const title = useQuietThreadShell(threadRef)?.title;
  return (
    <>
      {showsTabs ? (
        <WorkspacePageHeader electron={isElectron}>
          <ThreadTabs activeKey={scopedThreadKey(threadRef)}>
            <span className="min-w-0 flex-1 truncate px-1 font-medium text-sm" dir="auto">
              {title}
            </span>
          </ThreadTabs>
        </WorkspacePageHeader>
      ) : null}
      <Empty className="flex-1">
        <EmptyHeader>
          <EmptyTitle>
            <T>This thread is open in another window</T>
          </EmptyTitle>
        </EmptyHeader>
        <EmptyContent className="flex-row justify-center">
          <Button size="sm" onClick={() => closeThreadPopout(threadRef)}>
            <T>Bring back here</T>
          </Button>
          <Button size="sm" variant="outline" onClick={() => revealThreadPopout(threadRef)}>
            <T>Show window</T>
          </Button>
        </EmptyContent>
      </Empty>
    </>
  );
}
