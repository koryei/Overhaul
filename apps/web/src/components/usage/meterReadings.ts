import type { ServerProviderUsageWindow } from "@t3tools/contracts";
import {
  paceRemainingPercent,
  remainingPercent,
  usageLimitDisplayPercent,
  type LimitAccount,
  type LimitPoolWindow,
} from "@t3tools/shared/usageLimits";

export function accountInitials(email: string): string {
  const [local = "", domain = ""] = email.split("@");
  return `${local[0] ?? ""}${domain[0] ?? ""}`.toUpperCase() || "?";
}

/** The short name a segment carries: the account's own name, else its email initials. */
export function accountTag(account: LimitAccount): string | null {
  return account.displayName ?? (account.email ? accountInitials(account.email) : null);
}

export interface MeterSegment {
  readonly key: string;
  readonly account: LimitAccount;
  /** Null for an account that reads no percentage in this window, such as a $0 spend cap. */
  readonly window: ServerProviderUsageWindow | null;
  readonly tag: string | null;
  readonly left: number;
  readonly displayed: number;
}

export function meterSegments(window: LimitPoolWindow, showUsed: boolean): readonly MeterSegment[] {
  return window.columns.flatMap((column): MeterSegment[] => {
    const tag = accountTag(column.account);
    if (column.window === null) {
      return window.kind === "monthly" && column.account.limits.zeroSpendCap
        ? [
            {
              key: column.account.key,
              account: column.account,
              window: null,
              tag,
              left: 0,
              displayed: 0,
            },
          ]
        : [];
    }
    const left = remainingPercent(column.window);
    return [
      {
        key: column.account.key,
        account: column.account,
        window: column.window,
        tag,
        left,
        displayed: usageLimitDisplayPercent(left, showUsed),
      },
    ];
  });
}

/** Where an even pace would be on a meter by now, in the same direction as its fill. */
export function paceMarkPercent(
  window: ServerProviderUsageWindow,
  now: number,
  showUsed: boolean,
): number | null {
  const timeLeft = paceRemainingPercent(window, now);
  return timeLeft === null ? null : usageLimitDisplayPercent(timeLeft, showUsed);
}
