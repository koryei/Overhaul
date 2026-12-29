import { useLocation } from "@tanstack/react-router";
import { useGT } from "gt-react";
import { memo, type ReactNode } from "react";

import { MessagesSquareIcon } from "~/classicIcons";
import { isElectron } from "../../env";
import { useEnvironmentIdentificationMode } from "../../hooks/useSettings";
import { workspaceAreaProps } from "../../lib/workspaceFocus";
import { cn } from "../../lib/utils";
import { SidebarStageBackdrop, useSidebarStageBackdropVariant } from "../SidebarStageBackdrop";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
  useSidebarMobile,
} from "../ui/sidebar";
import { isAppModalPage, isSidebarUtilityPage, useNavigateToMainApp } from "./mainAppLocation";
import {
  SidebarAttentionBadge,
  useSidebarAttention,
  useSidebarAttentionSummary,
} from "./SidebarAttentionBadge";
import { useNavigationDestinations, type NavigationDestination } from "./useNavigationDestinations";

function RailButton(props: {
  readonly label: string;
  /** What the button says beyond its name, such as how many threads need you. */
  readonly summary?: string | null;
  readonly isActive: boolean;
  readonly onClick: () => void;
  readonly children: ReactNode;
}) {
  const { label, summary, isActive } = props;
  return (
    <SharedTooltipTrigger
      render={
        <SidebarMenuButton
          aria-current={isActive ? "page" : undefined}
          aria-label={summary ? `${label}. ${summary}` : label}
          isActive={isActive}
          onClick={props.onClick}
          size="icon"
        >
          {props.children}
        </SidebarMenuButton>
      }
      label={
        <>
          {label}
          {summary ? <span className="block text-muted-foreground">{summary}</span> : null}
        </>
      }
      side="right"
    />
  );
}

function RailDestination({ destination }: { readonly destination: NavigationDestination }) {
  return (
    <SidebarMenuItem>
      <RailButton
        label={destination.label}
        isActive={destination.isActive}
        onClick={destination.open}
      >
        {destination.icon}
      </RailButton>
    </SidebarMenuItem>
  );
}

/** Goes back to the chats from any other page; among them, it shows or hides their list. */
function RailThreads() {
  const gt = useGT();
  const { open, toggleSidebar } = useSidebar();
  const navigateToMainApp = useNavigateToMainApp();
  const isActive = useLocation({
    select: ({ pathname }) => !isSidebarUtilityPage(pathname) && !isAppModalPage(pathname),
  });
  const attention = useSidebarAttention();
  const summary = useSidebarAttentionSummary(attention);
  return (
    <SidebarMenuItem>
      <RailButton
        label={gt`Threads`}
        // An open list marks its own rows, so the count would only repeat them.
        summary={open ? null : summary}
        isActive={isActive}
        onClick={() => {
          if (isActive) toggleSidebar();
          else void navigateToMainApp();
        }}
      >
        <MessagesSquareIcon />
      </RailButton>
      {open ? null : <SidebarAttentionBadge attention={attention} surface="sidebar" />}
    </SidebarMenuItem>
  );
}

/** The app's pages beside the sidebar, in view whether it is open or not. */
export const NavigationRail = memo(function NavigationRail() {
  // Phones keep these in the sidebar sheet's footer.
  return useSidebarMobile().isMobile ? null : <NavigationRailContent />;
});

function NavigationRailContent() {
  const gt = useGT();
  const { open } = useSidebar();
  const { pages, settings, newWindow } = useNavigationDestinations();
  const backdropVariant = useSidebarStageBackdropVariant(useEnvironmentIdentificationMode());
  return (
    <div
      {...workspaceAreaProps("navigation", 0, gt`Navigation`)}
      role="navigation"
      className={cn(
        // Above the sidebar, which slides out from under it.
        "relative z-20 flex w-(--navigation-rail-width) shrink-0 flex-col items-center gap-4 bg-sidebar pt-(--window-titlebar-height) pb-(--sidebar-content-inset) text-sidebar-foreground surface-grain",
        // A flat page has no edge of its own, so the rail draws the line beside it.
        "after:pointer-events-none after:absolute after:inset-y-0 after:-right-px after:w-px after:bg-sidebar-border [[data-page-style=rounded]_&]:after:hidden",
        isElectron && "drag-region",
      )}
      // The sidebar's own colors, in every theme.
      data-app-sidebar=""
      data-navigation-rail=""
    >
      {backdropVariant && open ? (
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          {/* As wide as the rail and the list together, so the artwork runs on into the list's. */}
          <div className="absolute inset-y-0 left-0 w-[calc(var(--navigation-rail-width)+var(--sidebar-width))]">
            <SidebarStageBackdrop variant={backdropVariant} />
          </div>
        </div>
      ) : null}
      <SidebarMenu className="relative mt-(--sidebar-content-inset) w-8">
        <RailThreads />
        {pages.map((page) => (
          <RailDestination key={page.path} destination={page} />
        ))}
      </SidebarMenu>
      <SidebarMenu className="mt-auto w-8">
        {newWindow ? <RailDestination destination={newWindow} /> : null}
        <RailDestination destination={settings} />
      </SidebarMenu>
    </div>
  );
}
