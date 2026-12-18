import { render, screen } from "@testing-library/react-native";
import { type ReactNode } from "react";

import { areaColors } from "@/theme/palettes";
import { ProviderAreaTheme } from "@/theme/ThemeProvider";

import { ProviderAreaBadge } from "./ProviderAreaBadge";

function ProviderArea({ children }: Readonly<{ children: ReactNode }>) {
  return <ProviderAreaTheme>{children}</ProviderAreaTheme>;
}

describe("ProviderAreaBadge", () => {
  it("says it is the provider area, in the provider accent", async () => {
    await render(<ProviderAreaBadge />, { wrapper: ProviderArea });

    expect(screen.getByText("Provider area")).toHaveStyle({
      color: areaColors("light", "provider").primaryDark,
    });
  });
});
