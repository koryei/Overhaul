import { ArrowLeftIcon } from "~/classicIcons";
import type { ReactNode } from "react";
import { T, useGT } from "gt-react";
import { memo, useEffect } from "react";
import { useLocation } from "@tanstack/react-router";

import { useEnvironmentIdentificationMode } from "../../hooks/useSettings";
import { useInterfaceLook } from "../../interfaceLook";
import { useStableCallback } from "../../hooks/useStableCallback";
import { cn } from "../../lib/utils";

import {
  resolveEnvironmentIdentificationPillLabel,
  resolveSidebarStageBackdropVariant,
  SidebarStageBackdrop,
  useEnvironmentStageLabel,
} from "../SidebarStageBackdrop";
import { Badge } from "../ui/badge";
import {
  SidebarFooter,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  useSidebar,
  useSidebarMobile,
} from "../ui/sidebar";
import { isSidebarUtilityPage, useNavigateToMainApp } from "./mainAppLocation";
import { publishSidebarHistoryShelves, type SidebarHistoryShelf } from "./sidebarHistoryShelves";
import { SidebarThreadUndoNotice } from "./SidebarThreadUndoNotice";
import { SidebarNotices } from "./SidebarNotices";
import { SidebarUpdatePill } from "./SidebarUpdatePill";
import { useNavigationDestinations } from "./useNavigationDestinations";
import { observeResize } from "~/lib/observeResize";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";

export const SidebarChromeHeader = memo(function SidebarChromeHeader({
  isElectron,
}: {
  isElectron: boolean;
}) {
  const stageLabel = useEnvironmentStageLabel();
  const environmentIdentificationMode = useEnvironmentIdentificationMode();
  const gt = useGT();
  const backdropVariant = resolveSidebarStageBackdropVariant(
    stageLabel,
    environmentIdentificationMode,
  );
  const pillLabel =
    environmentIdentificationMode === "pill"
      ? resolveEnvironmentIdentificationPillLabel(stageLabel)
      : null;

  return (
    <div
      className={cn(
        // Not positioned: the backdrop fills the whole header row, behind the thread tools beside this.
        // The window's title bar height, so it stays level with the page header beside it.
        "flex h-(--window-titlebar-height) min-w-0 flex-1 flex-row items-center",
        isElectron && "drag-region",
      )}
    >
      {backdropVariant ? (
        // Starts under the navigation rail, which shows the first part of the same artwork.
        <div className="absolute inset-y-0 right-0 -left-(--navigation-rail-width)">
          <SidebarStageBackdrop variant={backdropVariant} />
        </div>
      ) : null}
      <div className="relative top-[calc(var(--workspace-controls-top)-env(safe-area-inset-top))] z-10 ml-[calc(var(--workspace-controls-left)-env(safe-area-inset-left))] flex shrink-0 items-center md:hidden">
        <SidebarTrigger
          variant={backdropVariant ? "media-navigation" : "ghost"}
          className="relative top-auto translate-y-0"
          aria-label={gt`Toggle main sidebar`}
        />
      </div>
      <div className="relative z-10 flex h-8 min-w-0 flex-1 flex-wrap content-start items-center overflow-hidden">
        {/* Full-height spacer for the left titlebar controls so a wrapping badge clips off-row instead of covering them. */}
        <div
          className={cn(
            "hidden h-8 shrink-0 md:block",
            isElectron
              ? "w-[calc(var(--workspace-controls-left)+var(--workspace-titlebar-control-size)*3+0.375rem-var(--navigation-rail-width))]"
              : "w-[var(--workspace-titlebar-content-left)]",
          )}
        />
        {pillLabel ? (
          <div className="ml-2 flex h-8 shrink-0 items-center pr-1 md:ml-0">
            <Badge data-environment-identification="pill" size="sm" variant="secondary">
              {pillLabel}
            </Badge>
          </div>
        ) : null}
      </div>
    </div>
  );
});

export function SidebarBrandWidthProbe({
  isElectron,
  onWidthChange,
}: {
  isElectron: boolean;
  onWidthChange: (width: number) => void;
}) {
  const observeWidth = (probe: HTMLDivElement) => {
    return observeResize(probe, ([entry]) => {
      if (entry) onWidthChange(entry.borderBoxSize[0]?.inlineSize ?? probe.offsetWidth);
    });
  };

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none invisible fixed top-0 left-0 flex w-max border-r border-transparent pr-2"
      ref={observeWidth}
    >
      <div
        className={cn(
          "flex shrink-0",
          isElectron
            ? "ml-[calc(var(--workspace-controls-left)+var(--workspace-titlebar-control-size)*3+0.375rem-var(--navigation-rail-width))]"
            : "ml-[var(--workspace-titlebar-content-left)]",
        )}
      >
        <div className="w-[6.25rem]" />
      </div>
    </div>
  );
}

function SidebarUtilityItem({
  icon,
  label,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <SidebarMenuItem className="shrink-0">
      <SharedTooltipTrigger
        render={
          <SidebarMenuButton aria-label={label} onClick={onClick} size="icon">
            {icon}
          </SidebarMenuButton>
        }
        label={label}
      />
    </SidebarMenuItem>
  );
}

interface SidebarHistoryShelfProps {
  snoozedCount: number;
  settledCount: number;
  onRevealShelf: (shelf: SidebarHistoryShelf) => void;
}

const SidebarUtilityMenu = memo(function SidebarUtilityMenu() {
  const { isMobile } = useSidebarMobile();
  const hasRail = useInterfaceLook().pageLinks === "left" && !isMobile;
  return (
    <SidebarMenu className="flex-row items-center">
      {hasRail ? null : <SidebarPageLinks />}
      <SidebarThreadUndoNotice />
      <SidebarUpdatePill />
    </SidebarMenu>
  );
});

function SidebarPageLinks() {
  const navigateToMainApp = useNavigateToMainApp();
  const { setOpenMobile } = useSidebarMobile();
  const { pages, settings, newWindow } = useNavigationDestinations();
  const isOnUtilityPage = useLocation({
    select: (location) => isSidebarUtilityPage(location.pathname),
  });
  if (isOnUtilityPage) {
    return (
      <SidebarMenuItem className="min-w-0 flex-1">
        <SidebarMenuButton
          onClick={() => {
            setOpenMobile(false);
            void navigateToMainApp();
          }}
        >
          <ArrowLeftIcon />
          <span>
            <T>Back</T>
          </span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  }
  return [settings, ...pages, ...(newWindow ? [newWindow] : [])].map((page) => (
    <SidebarUtilityItem key={page.path} icon={page.icon} label={page.label} onClick={page.open} />
  ));
}

/**
 * Snoozed and Settled sit collapsed under their headings. The command palette opens one the same
 * way a click on its heading does, after showing a hidden sidebar.
 */
function usePublishHistoryShelves({
  snoozedCount,
  settledCount,
  onRevealShelf,
}: SidebarHistoryShelfProps) {
  const { isMobile, open, openMobile, setOpen, setOpenMobile } = useSidebar();
  const reveal = useStableCallback((shelf: SidebarHistoryShelf) => {
    if (isMobile && !openMobile) setOpenMobile(true);
    if (!isMobile && !open) setOpen(true);
    onRevealShelf(shelf);
  });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- publishes shelf counts to the command palette's external store
  useEffect(
    () => publishSidebarHistoryShelves({ snoozed: snoozedCount, settled: settledCount, reveal }),
    [snoozedCount, settledCount, reveal],
  );
}

export const SidebarChromeFooter = memo(function SidebarChromeFooter({
  isElectron,
  ...shelves
}: SidebarHistoryShelfProps & { isElectron: boolean }) {
  usePublishHistoryShelves(shelves);
  return (
    <SidebarFooter className="relative">
      <SidebarNotices />
      <div className={cn(isElectron && "drag-region")}>
        <SidebarUtilityMenu />
      </div>
    </SidebarFooter>
  );
});
