import { describe, expect, it } from "vite-plus/test";

import { appAtomRegistry } from "./rpc/atomRegistry";
import { environmentThemeDefinitionsAtom, getThemeDefinition } from "./themePalette";

describe("bundled themes", () => {
  it("lists Moonlight when no server publishes a theme", () => {
    const listed = appAtomRegistry.get(environmentThemeDefinitionsAtom);
    expect(listed.map(({ id, label }) => [id, label])).toEqual([["moonlight", "Moonlight"]]);
    expect(getThemeDefinition("moonlight")?.css).toContain("--theme-background-image");
  });
});
