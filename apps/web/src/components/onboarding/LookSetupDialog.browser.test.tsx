import { DEFAULT_CLIENT_SETTINGS } from "@t3tools/contracts";
import { page, userEvent } from "vite-plus/test/browser";
import { expect, it } from "vite-plus/test";

import "~/index.css";

import { render } from "../../../test/render";
import { __setClientSettingsForTests } from "../../hooks/useSettings";
import { useInterfaceLook } from "../../interfaceLook";
import { openLookSetup } from "../../lookSetup";
import { LookSetupDialog } from "./LookSetupDialog";

function TabsState() {
  return <output>{useInterfaceLook().threadTabs ? "tabs on" : "tabs off"}</output>;
}

it("asks how much to show until it is answered, and applies each choice at once", async () => {
  await page.viewport(1280, 800);
  const app = (
    <>
      <TabsState />
      <LookSetupDialog />
    </>
  );
  openLookSetup();
  const dialog = page.getByRole("dialog");
  // T3 Code's own setup is still open.
  __setClientSettingsForTests({ ...DEFAULT_CLIENT_SETTINGS, onboardingCompletedAt: null });
  {
    await using _early = await render(app);
    await expect.element(dialog).not.toBeInTheDocument();
  }
  __setClientSettingsForTests({
    ...DEFAULT_CLIENT_SETTINGS,
    onboardingCompletedAt: "2026-01-01T00:00:00.000Z",
  });
  await using _screen = await render(app);
  await userEvent.click(dialog.getByRole("button", { name: /^Simple/ }));
  await expect.element(page.getByText("tabs off")).toBeInTheDocument();
  await userEvent.click(dialog.getByRole("button", { name: "Next" }));
  await userEvent.click(dialog.getByRole("switch", { name: "Thread tabs" }));
  await expect.element(page.getByText("tabs on")).toBeInTheDocument();
  await userEvent.click(dialog.getByRole("button", { name: "Done" }));
  await expect.element(dialog).not.toBeInTheDocument();

  openLookSetup();
  await expect.element(dialog).toBeVisible();
});
