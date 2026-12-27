import type { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { normalizeProviderAccentColor } from "@t3tools/client-runtime/state/provider-instance-display";
import {
  CHATGPT_USAGE_URL,
  collectHttpQuotaSources,
  collectLimitAccounts,
  collectLimitPools,
  displayLimitWindows,
  paceRemainingPercent,
  remainingPercent,
  sortUsageWindows,
  usageLimitDisplayPercent,
  type LimitAccount,
  type LimitPool,
  type LimitPoolWindow,
  type LimitPresentations,
  type ResetCreditChoice,
} from "@t3tools/shared/usageLimits";
import {
  collectExternalUsageLinks,
  collectLimitNotices,
  cursorUsageWindowDetails,
  formatDuration,
  formatResetsIn,
  resetCreditChoices,
} from "@t3tools/shared/usageLimitsCopy";
import { T, useGT, useMessages } from "gt-react";
import {
  createContext,
  use,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type RefObject,
} from "react";

import { ExternalLinkIcon, RotateCcwIcon } from "~/classicIcons";
import { useClientSettings, usePrimarySettings } from "../../hooks/useSettings";
import { observeResize } from "../../lib/observeResize";
import { formatUpcomingTimestamp } from "../../timestampFormat";
import { ensureLocalApi } from "../../localApi";
import { ProviderInstanceIcon } from "../chat/ProviderInstanceIcon";
import { UsageMeter } from "../chat/UsageMeter";
import { limitReading } from "../chat/ThreadDetailsUsage.logic";
import { ChatGptUsageButton } from "../settings/ChatGptUsageButton";
import { providerClients } from "../settings/providerDriverMeta";
import { RedactedSensitiveText } from "../settings/RedactedSensitiveText";
import { Button } from "../ui/button";
import { Popover, PopoverCreateHandle, PopoverPopup, PopoverTrigger } from "../ui/popover";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import { barColor, PaceIcon, ResetCreditDialog, useResetCredit } from "./UsageLimits";
import { accountTag, meterSegments, paceMarkPercent, type MeterSegment } from "./meterReadings";

// A segment narrower than this drops its inline tag and percent; the card still has them.
const SEGMENT_LABEL_MIN_WIDTH = 72;
// Room for the reset time beside the name and percent of one of several accounts.
const SEGMENT_RESET_MIN_WIDTH = 190;
const SEGMENT_GAP = 3;

type ExternalUsageLink = ReturnType<typeof collectExternalUsageLinks>[number];

interface SegmentPayload {
  readonly segment: MeterSegment;
  readonly pool: LimitPoolWindow;
  readonly redeem: ReturnType<typeof useResetCredit> | null;
}

const SegmentCardContext = createContext<ReturnType<
  typeof PopoverCreateHandle<SegmentPayload>
> | null>(null);

function driverLabel(driver: LimitAccount["driver"]) {
  return providerClients.get(driver)?.label ?? String(driver);
}

/**
 * Limits as Better T3 draws them: a block per provider, with a card for each limit it reports.
 * A card's bar has one segment per account, however many the provider has.
 */
export function UsageMeters({
  presentations,
  now,
  showChatGptSharing = false,
}: {
  readonly presentations: LimitPresentations;
  readonly now: number;
  readonly showChatGptSharing?: boolean;
}) {
  const showUsed = useClientSettings((settings) => settings.usageLimitsShowUsed);
  const gt = useGT();
  const m = useMessages();
  const [cardHandle] = useState(() => PopoverCreateHandle<SegmentPayload>());
  const cardActions = useRef<PopoverPrimitive.Root.Actions | null>(null);
  const pools = collectLimitPools(collectLimitAccounts(presentations), now);
  const providers = pools.filter((pool) => displayLimitWindows(pool).length > 0);
  const quotaSources = collectHttpQuotaSources(presentations);
  const notices = collectLimitNotices(presentations, m);
  const links = collectExternalUsageLinks(presentations, m);
  const unplacedLinks = links.filter(
    (link) => !providers.some((pool) => pool.driver === link.driver),
  );
  const chatGptOnCodexRow = showChatGptSharing && providers.some((pool) => pool.driver === "codex");

  if (providers.length === 0 && quotaSources.length === 0 && links.length === 0) {
    return (
      <div data-usage-meters="">
        {notices.length > 0 ? (
          notices.map((notice) => (
            <p key={notice} data-usage-muted-line="">
              {notice}
            </p>
          ))
        ) : (
          <p data-usage-muted-line="">
            <T>No limits reported</T>
          </p>
        )}
        {showChatGptSharing ? <ChatGptSharingLine /> : null}
      </div>
    );
  }

  return (
    <div data-usage-meters="">
      <SegmentCardContext value={cardHandle}>
        {providers.map((pool) => (
          <ProviderLimits
            key={pool.driver}
            pool={pool}
            now={now}
            links={links.filter((link) => link.driver === pool.driver)}
            showChatGptSharing={chatGptOnCodexRow && pool.driver === "codex"}
          />
        ))}
      </SegmentCardContext>
      <Popover handle={cardHandle} actionsRef={cardActions}>
        {({ payload }) =>
          payload ? (
            <ActiveSegmentCard
              handle={cardHandle}
              actions={cardActions}
              payload={payload}
              pools={pools}
              now={now}
            />
          ) : null
        }
      </Popover>
      {quotaSources.flatMap((source) =>
        (source.quotaAccounts ?? []).flatMap((account) =>
          account.windows.map((window) => {
            const left = remainingPercent(window);
            const reading = limitReading(window, now, showUsed);
            const resetsIn = formatResetsIn(window, now, m, "in");
            return (
              <div key={`${source.key}:${account.id}:${window.id}`} data-usage-quota-line="">
                <span data-usage-quota-name="">
                  {`${source.label} · ${account.label} · ${window.label}`}
                </span>
                <span data-usage-tone={reading.tone ?? undefined}>
                  {showUsed
                    ? gt`${{ used: usageLimitDisplayPercent(left, true) }}% used`
                    : gt`${{ remaining: left }}% left`}
                </span>
                {resetsIn ? <span data-usage-muted="">{resetsIn}</span> : null}
              </div>
            );
          }),
        ),
      )}
      {unplacedLinks.map((link) => (
        <div key={`${link.driver}:${link.url}`} data-usage-quota-line="">
          <span data-usage-quota-name="">{link.label}</span>
          <ManageUsageButton link={link} />
        </div>
      ))}
      {showChatGptSharing && !chatGptOnCodexRow ? <ChatGptSharingLine /> : null}
      {notices.map((notice) => (
        <p key={notice} data-usage-muted-line="">
          {notice}
        </p>
      ))}
    </div>
  );
}

function ChatGptSharingLine() {
  return (
    <div data-usage-quota-line="">
      <span data-usage-quota-name="">
        <T>ChatGPT shared usage</T>
      </span>
      <ChatGptUsageButton size="xs" />
    </div>
  );
}

function ProviderLimits({
  pool,
  now,
  links,
  showChatGptSharing,
}: {
  readonly pool: LimitPool;
  readonly now: number;
  readonly links: readonly ExternalUsageLink[];
  readonly showChatGptSharing: boolean;
}) {
  const m = useMessages();
  const label = driverLabel(pool.driver);
  return (
    <section data-usage-provider="" aria-label={label}>
      <header>
        <ProviderInstanceIcon
          driverKind={pool.driver}
          displayName={label}
          indicatorBackground="var(--background)"
          className="size-5"
          iconClassName="size-4"
        />
        <h2>{label}</h2>
        <span data-usage-provider-actions="">
          {links.map((link) => (
            <ManageUsageButton key={link.url} link={link} />
          ))}
          {showChatGptSharing ? <ChatGptUsageButton size="xs" /> : null}
        </span>
      </header>
      {displayLimitWindows(pool).map((window) => {
        const details =
          pool.driver === "cursor" ? cursorUsageWindowDetails(window.id, pool, m) : undefined;
        return (
          <LimitCard
            key={`${window.kind}:${window.id}`}
            pool={pool}
            window={window}
            label={details?.label ?? window.label}
            now={now}
          />
        );
      })}
    </section>
  );
}

/** One limit: its name, how much is left, whether that lasts, and the bar. */
function LimitCard({
  pool,
  window,
  label,
  now,
}: {
  readonly pool: LimitPool;
  readonly window: LimitPoolWindow;
  readonly label: string;
  readonly now: number;
}) {
  const showUsed = useClientSettings((settings) => settings.usageLimitsShowUsed);
  const gt = useGT();
  const m = useMessages();
  const reading = limitReading(window, now, showUsed);
  const refill = window.columns.length > 1 ? reading.next : null;
  return (
    <div data-usage-limit="">
      <div data-usage-limit-head="">
        <h3>{label}</h3>
        <p>
          <span data-usage-limit-figure="" data-usage-tone={reading.tone ?? undefined}>
            {reading.displayed}%
          </span>
          <span data-usage-muted="">
            {showUsed ? (
              <T context="consumed usage percentage">used</T>
            ) : (
              <T context="remaining usage percentage">left</T>
            )}
          </span>
          {reading.pace ? <PaceIcon pace={reading.pace} /> : null}
        </p>
        {refill ? (
          <span data-usage-limit-refill="">
            {gt`+${{ percent: refill.restoresPercent }}% in ${{ duration: formatDuration(refill.at - now, m) }}`}
          </span>
        ) : null}
      </div>
      <LimitBar pool={pool} window={window} now={now} />
    </div>
  );
}

function LimitBar({
  pool,
  window,
  now,
}: {
  readonly pool: LimitPool;
  readonly window: LimitPoolWindow;
  readonly now: number;
}) {
  const showUsed = useClientSettings((settings) => settings.usageLimitsShowUsed);
  const [bar, setBar] = useState<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(0);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- measures the bar so narrow segments drop their inline label
  useLayoutEffect(() => {
    if (!bar) return;
    const measure = () => setWidth(bar.getBoundingClientRect().width);
    measure();
    return observeResize(bar, measure);
  }, [bar]);
  const segments = meterSegments(window, showUsed);
  const count = segments.length;
  const segmentWidth = count === 0 ? 0 : (width - SEGMENT_GAP * (count - 1)) / count;
  // A single account's segment would repeat the card's number.
  const showName = count > 1 && segmentWidth >= SEGMENT_LABEL_MIN_WIDTH;
  const showReset =
    segmentWidth >= (count > 1 ? SEGMENT_RESET_MIN_WIDTH : 2 * SEGMENT_LABEL_MIN_WIDTH);
  return (
    <div ref={setBar} data-usage-limit-bar="">
      {segments.map((segment) => {
        const props = {
          segment,
          pool: window,
          color: normalizeProviderAccentColor(segment.account.accentColor) ?? barColor(pool.driver),
          showName,
          showReset,
          now,
        };
        return segment.account.redeem ? (
          <RedeemableSegment key={segment.key} redeemAt={segment.account.redeem} {...props} />
        ) : (
          <SegmentButton key={segment.key} redeem={null} {...props} />
        );
      })}
    </div>
  );
}

function RedeemableSegment({
  redeemAt,
  ...props
}: Omit<Parameters<typeof SegmentButton>[0], "redeem"> & {
  readonly redeemAt: NonNullable<LimitAccount["redeem"]>;
}) {
  const redeem = useResetCredit(redeemAt.environmentId);
  const gt = useGT();
  return (
    <>
      <SegmentButton redeem={redeem} {...props} />
      <ResetCreditDialog
        open={redeem.confirming}
        onOpenChange={redeem.setConfirming}
        choice={redeem.choice}
        onConfirm={() => void redeem.redeem()}
        disabled={!redeem.canManageProviders}
      />
      {/* The card closed before the confirm, so progress and the outcome need a home outside it. */}
      {redeem.busy || redeem.status ? (
        <span role="status" data-usage-meter-status="">
          {`${props.segment.tag ?? driverLabel(props.segment.account.driver)} `}
          {redeem.busy ? gt`Using reset credit…` : redeem.status}
        </span>
      ) : null}
    </>
  );
}

function SegmentButton({
  segment,
  pool,
  redeem,
  color,
  showName,
  showReset,
  now,
}: {
  readonly segment: MeterSegment;
  readonly pool: LimitPoolWindow;
  readonly redeem: ReturnType<typeof useResetCredit> | null;
  readonly color: string;
  readonly showName: boolean;
  readonly showReset: boolean;
  readonly now: number;
}) {
  const showUsed = useClientSettings((settings) => settings.usageLimitsShowUsed);
  const handle = use(SegmentCardContext);
  const gt = useGT();
  const m = useMessages();
  const triggerId = useId();
  const { account, window } = segment;
  const name = segment.tag ?? driverLabel(account.driver);
  const resetsIn = window ? formatResetsIn(window, now, m) : null;
  const timeLeft = window ? paceRemainingPercent(window, now) : null;
  const label = window
    ? [
        showUsed
          ? gt`${{ name }}: ${{ used: segment.displayed }}% used`
          : gt`${{ name }}: ${{ remaining: segment.left }}% left`,
        resetsIn,
        timeLeft === null ? null : gt`${{ timeLeft }}% of the window left`,
      ]
        .filter(Boolean)
        .join(", ")
    : gt`${{ name }}: $0 cap`;
  const payload: SegmentPayload = { segment, pool, redeem };
  const mark = window ? paceMarkPercent(window, now, showUsed) : null;
  const resetMs = window?.resetsAt ? Date.parse(window.resetsAt) - now : Number.NaN;
  // Keyboard focus shows the card as hover does, without moving focus into it.
  const onFocus = (event: FocusEvent<HTMLButtonElement>) => {
    if (handle && event.currentTarget.matches(":focus-visible")) handle.open(triggerId);
  };
  const onBlur = (event: FocusEvent<HTMLButtonElement>) => {
    const next = event.relatedTarget;
    if (
      next instanceof Element &&
      (next.closest("[data-usage-segment-card]") || next.closest("[data-usage-segment]"))
    ) {
      return;
    }
    handle?.close();
  };
  return (
    <PopoverTrigger
      id={triggerId}
      handle={handle ?? undefined}
      payload={payload}
      openOnHover
      delay={80}
      render={
        <button
          type="button"
          data-usage-segment=""
          data-empty={window === null ? "" : undefined}
          aria-label={label}
          onFocus={onFocus}
          onBlur={onBlur}
        />
      }
    >
      {window ? (
        <span data-usage-segment-level="" style={{ color }}>
          <UsageMeter fill={segment.displayed} mark={mark} />
        </span>
      ) : null}
      <span aria-hidden data-usage-segment-label="">
        {showName || window === null ? (
          <span data-usage-segment-chip="">
            {showName && segment.tag ? <span data-usage-segment-tag="">{segment.tag}</span> : null}
            <span>{window ? `${segment.displayed}%` : gt`$0 cap`}</span>
          </span>
        ) : null}
        {showReset && resetMs > 0 ? (
          // One account's chip keeps to the half its pace line is not in.
          <span
            data-usage-segment-chip=""
            data-side={!showName && mark !== null && mark > 50 ? "start" : "end"}
          >
            <RotateCcwIcon />
            {formatDuration(resetMs, m)}
          </span>
        ) : null}
      </span>
    </PopoverTrigger>
  );
}

function ActiveSegmentCard({
  handle,
  actions,
  payload,
  pools,
  now,
}: {
  readonly handle: ReturnType<typeof PopoverCreateHandle<SegmentPayload>>;
  readonly actions: RefObject<PopoverPrimitive.Root.Actions | null>;
  readonly payload: SegmentPayload;
  readonly pools: readonly LimitPool[];
  readonly now: number;
}) {
  const available = pools.some((pool) =>
    pool.accounts.some((account) => account.key === payload.segment.account.key),
  );
  // The trigger is gone, so the card has nothing to anchor to; unmount it before paint.
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- closes the card and unmounts the Base UI popup before paint when its segment is gone
  useLayoutEffect(() => {
    if (available) return;
    handle.close();
    actions.current?.unmount();
  }, [available, handle, actions]);
  return (
    <PopoverPopup
      side="top"
      sideOffset={8}
      padding="compact"
      // Focus stays on a segment opened by keyboard focus; a click moves it in, to reach actions.
      initialFocus={(openType) => openType !== ""}
    >
      <SegmentCard
        {...payload}
        now={now}
        onRedeem={(choice) => {
          handle.close();
          payload.redeem?.confirm(choice);
        }}
      />
    </PopoverPopup>
  );
}

/** The account behind a segment: every window it reports, and its reset credits. */
function SegmentCard({
  segment,
  pool,
  redeem,
  now,
  onRedeem,
}: SegmentPayload & {
  readonly now: number;
  readonly onRedeem: (choice: ResetCreditChoice) => void;
}) {
  const showUsed = useClientSettings((settings) => settings.usageLimitsShowUsed);
  const timestampFormat = usePrimarySettings((settings) => settings.timestampFormat);
  const gt = useGT();
  const m = useMessages();
  const { account } = segment;
  const windows = sortUsageWindows(account.driver, account.limits.windows);
  const shown = segment.window;
  const timeLeft = shown ? paceRemainingPercent(shown, now) : null;
  const refill = pool.resets.find((reset) => reset.member.account.key === account.key);
  const where =
    account.environments.length > 0
      ? account.environments.map((environment) => environment.label).join(", ")
      : account.sourceLabel;
  const choices =
    redeem && account.redeem && account.limits.resetCredits?.availableCount
      ? resetCreditChoices(account.limits.resetCredits, account.redeem.input, now, true, m)
      : [];
  const title = account.displayName ?? driverLabel(account.driver);
  const tag = accountTag(account);
  return (
    <div data-usage-segment-card="">
      <div data-usage-card-title="">
        {tag && tag !== title ? <span data-usage-tag="">{tag}</span> : null}
        <span>{title}</span>
        {account.plan ? <span data-usage-muted="">{account.plan}</span> : null}
      </div>
      {account.email ? (
        <RedactedSensitiveText
          value={account.email}
          ariaLabel={gt`Toggle account email visibility`}
          revealTooltip={gt`Click to reveal email`}
          hideTooltip={gt`Click to hide email`}
          className="w-fit"
        />
      ) : null}
      {where ? <span data-usage-muted="">{where}</span> : null}
      <dl data-usage-card-rows="">
        {windows.map((window) => {
          const left = remainingPercent(window);
          const reading = limitReading(window, now, showUsed);
          return (
            <div key={window.id}>
              <dt>{window.label}</dt>
              <dd data-usage-tone={reading.tone ?? undefined}>
                {showUsed
                  ? gt`${{ used: usageLimitDisplayPercent(left, true) }}% used`
                  : gt`${{ remaining: left }}% left`}
              </dd>
              <dd data-usage-muted="">
                {window.resetsAt
                  ? formatUpcomingTimestamp(window.resetsAt, timestampFormat, now, undefined, m)
                  : ""}
              </dd>
            </div>
          );
        })}
        {timeLeft !== null ? (
          <div>
            <dt>
              <T>Even pace</T>
            </dt>
            <dd data-usage-card-wide="">
              {showUsed
                ? gt`${{ elapsed: usageLimitDisplayPercent(timeLeft, true) }}% used by now`
                : gt`${{ timeLeft }}% left by now`}
            </dd>
          </div>
        ) : null}
        {refill && refill.restoresPercent > 0 && pool.members.length > 1 ? (
          <div>
            <dt>{gt({ context: "a reset credit restores part of the pool" })`Restores`}</dt>
            <dd data-usage-card-wide="">{gt`+${{ percent: refill.restoresPercent }}% of pool`}</dd>
          </div>
        ) : null}
      </dl>
      {choices.length > 0 && redeem ? (
        <div data-usage-card-actions="">
          {choices.map((choice) => (
            <span key={choice.key}>
              <span data-usage-muted="">{choice.summary}</span>
              {choice.availableCount > 0 ? (
                <Button
                  size="xs"
                  variant="outline"
                  disabled={redeem.busy || !redeem.canManageProviders}
                  onClick={() => onRedeem(choice)}
                >
                  {redeem.busy ? gt`Using…` : choice.actionLabel}
                </Button>
              ) : null}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function ExternalUsageMessage({ link }: { readonly link: ExternalUsageLink }) {
  return link.url === CHATGPT_USAGE_URL ? (
    <T>
      T3 Code cannot show limits for ChatGPT connections. View your usage in ChatGPT, or use a Codex
      CLI subscription login to see limits here.
    </T>
  ) : (
    (link.message ?? null)
  );
}

/** Opens the provider's own usage page; what it covers is in the tooltip, not on the page. */
function ManageUsageButton({ link }: { readonly link: ExternalUsageLink }) {
  const gt = useGT();
  return (
    <SharedTooltipTrigger
      render={
        <Button
          variant="ghost-muted"
          size="xs"
          onClick={() => void ensureLocalApi().shell.openExternal(link.url)}
        />
      }
      label={
        <span className="flex max-w-72 flex-col gap-0.5">
          <span>
            <ExternalUsageMessage link={link} />
          </span>
          <span className="text-muted-foreground">{link.accounts.join(", ")}</span>
        </span>
      }
    >
      {gt`Manage usage`}
      <ExternalLinkIcon className="size-3.5" aria-hidden="true" />
    </SharedTooltipTrigger>
  );
}
