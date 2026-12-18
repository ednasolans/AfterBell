import { render, screen } from "@testing-library/react-native";

import { lightColors } from "@/theme/palettes";

import { ENROLMENT_STATES } from "../types";
import {
  ENROLMENT_STATE_LOOKS,
  EnrolmentStateBadge,
} from "./EnrolmentStateBadge";

describe("EnrolmentStateBadge", () => {
  it.each([
    ["pending_payment", "Pending payment", lightColors.warning],
    ["active", "Active", lightColors.success],
    ["expired", "Expired", lightColors.textMuted],
  ] as const)("shows %s as %s in its colour", async (state, label, color) => {
    await render(<EnrolmentStateBadge state={state} />);

    expect(screen.getByText(label)).toHaveStyle({ color });
  });

  it("gives each state its own colour and icon", () => {
    const looks = ENROLMENT_STATES.map((state) => ENROLMENT_STATE_LOOKS[state]);

    expect(new Set(looks.map((look) => look.color)).size).toBe(3);
    expect(new Set(looks.map((look) => look.icon)).size).toBe(3);
  });
});
