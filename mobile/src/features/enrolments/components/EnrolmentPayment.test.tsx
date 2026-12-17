import { render, screen } from "@testing-library/react-native";

import { type EnrolmentRequest } from "../types";
import { EnrolmentPayment } from "./EnrolmentPayment";

// The web build: the Stripe PaymentSheet does not exist there
jest.mock("@/features/payments/paymentSheet", () => ({
  PAYMENTS_SUPPORTED: false,
  openPaymentSheet: jest.fn(),
}));

const ACCEPTED: EnrolmentRequest = {
  id: "r1",
  activityId: "a1",
  activityTitle: "Swimming",
  activityCategory: "football",
  activityPhotoPath: null,
  activityAvailable: true,
  activityPrice: 30,
  activityPricePeriod: "per_month",
  activityStartDate: null,
  activityEndDate: null,
  familyProfileId: "anna",
  familyProfileName: "Anna",
  message: null,
  status: "accepted",
  createdAt: "2027-07-01T10:00:00Z",
  paidAt: null,
};

describe("EnrolmentPayment on the web", () => {
  it("sends the family to the mobile app to pay", async () => {
    await render(
      <EnrolmentPayment
        request={ACCEPTED}
        confirmation={null}
        disabled={false}
        error={null}
        onPay={jest.fn()}
      />,
    );

    expect(
      screen.getByText("Payment is only available in the mobile app"),
    ).toBeOnTheScreen();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
