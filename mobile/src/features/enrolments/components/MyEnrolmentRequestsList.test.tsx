import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { Alert } from "react-native";

import { createPaymentIntent } from "@/features/payments/api/createPaymentIntent";
import { PaymentError } from "@/features/payments/paymentErrors";
import { openPaymentSheet } from "@/features/payments/paymentSheet";
import { ACTIVITY_IMAGES } from "@/lib/activityVisuals";
import { formatDate, formatDateRange } from "@/lib/dates";
import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";

import { cancelEnrolmentRequest } from "../api/cancelEnrolmentRequest";
import { fetchMyEnrolmentRequests } from "../api/fetchMyEnrolmentRequests";
import { type EnrolmentRequest } from "../types";
import {
  MyEnrolmentRequestsList,
  type MyRequestsSection,
} from "./MyEnrolmentRequestsList";

const mockFocusEffect = jest.fn();

jest.mock("expo-router", () => ({
  useFocusEffect: (effect: () => void) => mockFocusEffect(effect),
}));
jest.mock("../api/fetchMyEnrolmentRequests", () => ({
  fetchMyEnrolmentRequests: jest.fn(),
}));
jest.mock("../api/cancelEnrolmentRequest", () => ({
  cancelEnrolmentRequest: jest.fn(),
}));
jest.mock("@/features/payments/api/createPaymentIntent", () => ({
  createPaymentIntent: jest.fn(),
}));
jest.mock("@/features/payments/paymentSheet", () => ({
  PAYMENTS_SUPPORTED: true,
  openPaymentSheet: jest.fn(),
}));

const REQUEST: EnrolmentRequest = {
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
  message: "Hello",
  status: "pending",
  createdAt: "2027-07-01T10:00:00Z",
  paidAt: null,
};

async function renderList(
  section: MyRequestsSection = "requests",
  onReview = jest.fn(),
) {
  const onExplore = jest.fn();
  await render(
    <MyEnrolmentRequestsList
      section={section}
      onExplore={onExplore}
      onReview={onReview}
    />,
    { wrapper: createQueryClientWrapper(createTestQueryClient()) },
  );
  return onExplore;
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("MyEnrolmentRequestsList", () => {
  it("shows each request with its activity, profile, date and status", async () => {
    jest
      .mocked(fetchMyEnrolmentRequests)
      .mockResolvedValue([
        REQUEST,
        { ...REQUEST, id: "r2", familyProfileName: "Pau", status: "rejected" },
      ]);
    await renderList();

    expect(await screen.findByText("For Anna")).toBeOnTheScreen();
    expect(screen.getAllByText("Swimming")).toHaveLength(2);
    expect(
      screen.getAllByText(`Sent on ${formatDate("2027-07-01")}`),
    ).toHaveLength(2);
    expect(screen.getByText("Pending")).toBeOnTheScreen();
    expect(screen.getByText("Rejected")).toBeOnTheScreen();
    expect(screen.getAllByText("Hello")).toHaveLength(2);
  });

  it("shows the photo of each activity, grey when it is no longer available", async () => {
    jest.mocked(fetchMyEnrolmentRequests).mockResolvedValue([
      { ...REQUEST, activityPhotoPath: "provider-1/photo.jpg" },
      { ...REQUEST, id: "r2", activityAvailable: false },
    ]);
    await renderList();

    await screen.findByText("No longer available");
    const [available, unavailable] =
      screen.getAllByTestId("activity-thumbnail");
    const [{ uri }] = available.props.source;
    expect(uri).toContain("activity-photos/provider-1/photo.jpg");
    expect(available.parent).not.toHaveStyle({ filter: [{ grayscale: 1 }] });
    expect(unavailable.props.source).toEqual([
      { uri: ACTIVITY_IMAGES.football },
    ]);
    expect(unavailable.parent).toHaveStyle({ filter: [{ grayscale: 1 }] });
  });

  it("only lets cancel active requests", async () => {
    jest
      .mocked(fetchMyEnrolmentRequests)
      .mockResolvedValue([
        REQUEST,
        { ...REQUEST, id: "r2", familyProfileName: "Pau", status: "cancelled" },
      ]);
    await renderList();

    expect(
      await screen.findByRole("button", {
        name: "Cancel the request of Anna for Swimming",
      }),
    ).toBeOnTheScreen();
    expect(
      screen.queryByRole("button", {
        name: "Cancel the request of Pau for Swimming",
      }),
    ).toBeNull();
  });

  it("cancels a request after confirming it", async () => {
    jest.mocked(fetchMyEnrolmentRequests).mockResolvedValue([REQUEST]);
    jest.mocked(cancelEnrolmentRequest).mockResolvedValue();
    const alert = jest.spyOn(Alert, "alert");
    await renderList();

    await fireEvent.press(
      await screen.findByRole("button", {
        name: "Cancel the request of Anna for Swimming",
      }),
    );
    const buttons = alert.mock.calls[0][2] ?? [];
    await act(async () => {
      buttons.find((button) => button.style === "destructive")?.onPress?.();
    });

    await waitFor(() =>
      expect(cancelEnrolmentRequest).toHaveBeenCalledWith(
        "r1",
        expect.anything(),
      ),
    );
  });

  it("does not cancel when the family keeps the request", async () => {
    jest.mocked(fetchMyEnrolmentRequests).mockResolvedValue([REQUEST]);
    const alert = jest.spyOn(Alert, "alert");
    await renderList();

    await fireEvent.press(
      await screen.findByRole("button", {
        name: "Cancel the request of Anna for Swimming",
      }),
    );
    const buttons = alert.mock.calls[0][2] ?? [];
    await act(async () => {
      buttons.find((button) => button.style === "cancel")?.onPress?.();
    });

    expect(cancelEnrolmentRequest).not.toHaveBeenCalled();
  });

  it("shows why a cancellation failed", async () => {
    jest.mocked(fetchMyEnrolmentRequests).mockResolvedValue([REQUEST]);
    jest
      .mocked(cancelEnrolmentRequest)
      .mockRejectedValue(new Error("Network request failed"));
    const alert = jest.spyOn(Alert, "alert");
    await renderList();

    await fireEvent.press(
      await screen.findByRole("button", {
        name: "Cancel the request of Anna for Swimming",
      }),
    );
    const buttons = alert.mock.calls[0][2] ?? [];
    await act(async () => {
      buttons.find((button) => button.style === "destructive")?.onPress?.();
    });

    expect(
      await screen.findByText(
        "The request could not be cancelled. Please try again.",
      ),
    ).toBeOnTheScreen();
  });

  it("marks the activities that are no longer available", async () => {
    jest
      .mocked(fetchMyEnrolmentRequests)
      .mockResolvedValue([{ ...REQUEST, activityAvailable: false }]);
    await renderList();

    expect(await screen.findByText("No longer available")).toBeOnTheScreen();
  });

  it("lets review the activity of an accepted request", async () => {
    jest
      .mocked(fetchMyEnrolmentRequests)
      .mockResolvedValue([{ ...REQUEST, status: "accepted" }]);
    const onReview = jest.fn();
    await renderList("enrolments", onReview);

    await fireEvent.press(
      await screen.findByRole("button", { name: "Review Swimming" }),
    );

    expect(onReview).toHaveBeenCalledWith("a1");
  });

  it("does not offer to review a request that is not accepted", async () => {
    jest.mocked(fetchMyEnrolmentRequests).mockResolvedValue([REQUEST]);
    await renderList();
    await screen.findByText("For Anna");

    expect(
      screen.queryByRole("button", { name: "Review Swimming" }),
    ).not.toBeOnTheScreen();
  });

  it("offers to review an accepted request of an activity that is no longer available", async () => {
    jest
      .mocked(fetchMyEnrolmentRequests)
      .mockResolvedValue([
        { ...REQUEST, status: "accepted", activityAvailable: false },
      ]);
    await renderList("enrolments");

    expect(
      await screen.findByRole("button", { name: "Review Swimming" }),
    ).toBeOnTheScreen();
  });

  it("shows an empty state with a link to the activities", async () => {
    jest.mocked(fetchMyEnrolmentRequests).mockResolvedValue([]);
    const onExplore = await renderList();

    await fireEvent.press(
      await screen.findByRole("button", { name: "Explore activities" }),
    );

    expect(
      screen.getByText("You have not sent any requests yet."),
    ).toBeOnTheScreen();
    expect(onExplore).toHaveBeenCalled();
  });

  it("shows an error with a retry", async () => {
    jest
      .mocked(fetchMyEnrolmentRequests)
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValue([REQUEST]);
    await renderList();

    expect(
      await screen.findByText("Your requests could not be loaded."),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: /retry|again/i }));

    expect(await screen.findByText("For Anna")).toBeOnTheScreen();
  });

  it("loads the requests again when the family comes back to the screen", async () => {
    jest.mocked(fetchMyEnrolmentRequests).mockResolvedValue([REQUEST]);
    await renderList();
    await screen.findByText("For Anna");

    const effect = mockFocusEffect.mock.lastCall?.[0] as () => void;
    await act(async () => {
      effect(); // first focus: the query has just loaded
      effect(); // the family comes back
    });

    await waitFor(() =>
      expect(fetchMyEnrolmentRequests).toHaveBeenCalledTimes(2),
    );
  });

  describe("payment", () => {
    const ACCEPTED: EnrolmentRequest = { ...REQUEST, status: "accepted" };
    const PAID: EnrolmentRequest = {
      ...ACCEPTED,
      paidAt: "2027-07-03T10:00:00Z",
    };
    const PAY_BUTTON = "Pay 30 € per month for Anna in Swimming";

    beforeEach(() => {
      jest.mocked(createPaymentIntent).mockResolvedValue({
        clientSecret: "pi_1_secret",
        amountCents: 3000,
        currency: "eur",
        pricePeriod: "per_month",
      });
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it("pays an accepted request and waits until the webhook marks it as paid", async () => {
      jest.useFakeTimers();
      jest
        .mocked(fetchMyEnrolmentRequests)
        .mockResolvedValueOnce([ACCEPTED])
        .mockResolvedValueOnce([ACCEPTED])
        .mockResolvedValue([PAID]);
      jest.mocked(openPaymentSheet).mockResolvedValue("paid");
      await renderList("enrolments");

      await fireEvent.press(
        await screen.findByRole("button", { name: PAY_BUTTON }),
      );

      expect(createPaymentIntent).toHaveBeenCalledWith("r1");
      expect(openPaymentSheet).toHaveBeenCalledWith("pi_1_secret");
      expect(
        await screen.findByText("Payment received, confirming…"),
      ).toBeOnTheScreen();

      // Not paid yet at the first reload, paid at the second one
      await act(async () => {
        jest.advanceTimersByTime(2000);
      });
      expect(
        screen.getByText("Payment received, confirming…"),
      ).toBeOnTheScreen();
      await act(async () => {
        jest.advanceTimersByTime(2000);
      });

      expect(
        await screen.findByText(`Paid on ${formatDate("2027-07-03")}`),
      ).toBeOnTheScreen();
      expect(screen.queryByText("Payment received, confirming…")).toBeNull();
      expect(screen.queryByRole("button", { name: PAY_BUTTON })).toBeNull();
    });

    it("says that the payment will appear later when the webhook is slow", async () => {
      jest.useFakeTimers();
      jest.mocked(fetchMyEnrolmentRequests).mockResolvedValue([ACCEPTED]);
      jest.mocked(openPaymentSheet).mockResolvedValue("paid");
      await renderList("enrolments");

      await fireEvent.press(
        await screen.findByRole("button", { name: PAY_BUTTON }),
      );
      await screen.findByText("Payment received, confirming…");
      await act(async () => {
        jest.advanceTimersByTime(20000);
      });

      expect(
        screen.getByText(
          "Your payment is being confirmed. It will appear here shortly.",
        ),
      ).toBeOnTheScreen();
      const reloads = jest.mocked(fetchMyEnrolmentRequests).mock.calls.length;
      await act(async () => {
        jest.advanceTimersByTime(10000);
      });
      // It stops reloading
      expect(jest.mocked(fetchMyEnrolmentRequests).mock.calls).toHaveLength(
        reloads,
      );
    });

    it("does nothing when the family closes the sheet", async () => {
      jest.mocked(fetchMyEnrolmentRequests).mockResolvedValue([ACCEPTED]);
      jest.mocked(openPaymentSheet).mockResolvedValue("cancelled");
      await renderList("enrolments");

      await fireEvent.press(
        await screen.findByRole("button", { name: PAY_BUTTON }),
      );

      await waitFor(() => expect(openPaymentSheet).toHaveBeenCalled());
      expect(
        screen.getByRole("button", { name: PAY_BUTTON }),
      ).toBeOnTheScreen();
      expect(screen.queryByText("Payment received, confirming…")).toBeNull();
      expect(
        screen.queryByText(
          "The payment could not be completed. Please try again.",
        ),
      ).toBeNull();
    });

    it("explains why the payment could not start and reloads the list", async () => {
      jest.mocked(fetchMyEnrolmentRequests).mockResolvedValue([ACCEPTED]);
      jest
        .mocked(createPaymentIntent)
        .mockRejectedValue(new PaymentError("already_paid"));
      await renderList("enrolments");

      await fireEvent.press(
        await screen.findByRole("button", { name: PAY_BUTTON }),
      );

      expect(
        await screen.findByText("This enrolment is already paid"),
      ).toBeOnTheScreen();
      expect(openPaymentSheet).not.toHaveBeenCalled();
      await waitFor(() =>
        expect(fetchMyEnrolmentRequests).toHaveBeenCalledTimes(2),
      );
    });

    it("shows a paid request without the Pay and Cancel buttons", async () => {
      jest.mocked(fetchMyEnrolmentRequests).mockResolvedValue([PAID]);
      await renderList("enrolments");

      expect(
        await screen.findByText(`Paid on ${formatDate("2027-07-03")}`),
      ).toBeOnTheScreen();
      expect(screen.queryByRole("button", { name: PAY_BUTTON })).toBeNull();
      expect(
        screen.queryByRole("button", {
          name: "Cancel the request of Anna for Swimming",
        }),
      ).toBeNull();
    });

    it("shows a free activity without a Pay button", async () => {
      jest
        .mocked(fetchMyEnrolmentRequests)
        .mockResolvedValue([{ ...ACCEPTED, activityPrice: 0 }]);
      await renderList("enrolments");

      expect(await screen.findByText("Free")).toBeOnTheScreen();
      expect(screen.queryByRole("button", { name: /^Pay/ })).toBeNull();
    });

    it("cannot pay a request that is not accepted yet", async () => {
      jest.mocked(fetchMyEnrolmentRequests).mockResolvedValue([REQUEST]);
      await renderList();

      await screen.findByText("For Anna");
      expect(screen.queryByRole("button", { name: /^Pay/ })).toBeNull();
    });
  });

  describe("sections", () => {
    const ACCEPTED: EnrolmentRequest = {
      ...REQUEST,
      id: "r2",
      activityTitle: "Chess",
      status: "accepted",
      activityStartDate: "2027-09-01",
      activityEndDate: "2099-06-30",
    };

    it("leaves the accepted requests out of the requests", async () => {
      jest
        .mocked(fetchMyEnrolmentRequests)
        .mockResolvedValue([REQUEST, ACCEPTED]);
      await renderList("requests");

      expect(await screen.findByText("Swimming")).toBeOnTheScreen();
      expect(screen.queryByText("Chess")).not.toBeOnTheScreen();
    });

    it("only shows the accepted requests in the enrolments", async () => {
      jest
        .mocked(fetchMyEnrolmentRequests)
        .mockResolvedValue([REQUEST, ACCEPTED]);
      await renderList("enrolments");

      expect(await screen.findByText("Chess")).toBeOnTheScreen();
      expect(screen.queryByText("Swimming")).not.toBeOnTheScreen();
    });

    it("shows the dates and the price of an enrolment", async () => {
      jest.mocked(fetchMyEnrolmentRequests).mockResolvedValue([ACCEPTED]);
      await renderList("enrolments");

      expect(
        await screen.findByText(
          formatDateRange("2027-09-01", "2099-06-30") ?? "",
        ),
      ).toBeOnTheScreen();
      expect(screen.getByText("30 € per month")).toBeOnTheScreen();
    });

    it("says that a whole-year enrolment has no dates", async () => {
      jest
        .mocked(fetchMyEnrolmentRequests)
        .mockResolvedValue([
          { ...ACCEPTED, activityStartDate: null, activityEndDate: null },
        ]);
      await renderList("enrolments");

      expect(await screen.findByText("All year round")).toBeOnTheScreen();
    });

    it.each([
      ["not paid yet", ACCEPTED, "Pending payment"],
      ["paid", { ...ACCEPTED, paidAt: "2027-07-03T10:00:00Z" }, "Active"],
      ["free", { ...ACCEPTED, activityPrice: 0 }, "Active"],
      [
        "of an activity that has ended",
        { ...ACCEPTED, activityEndDate: "2020-06-30" },
        "Expired",
      ],
    ])("shows the state of an enrolment %s", async (_, enrolment, label) => {
      jest.mocked(fetchMyEnrolmentRequests).mockResolvedValue([enrolment]);
      await renderList("enrolments");

      expect(await screen.findByText(label)).toBeOnTheScreen();
    });

    it("shows an empty state for the enrolments", async () => {
      jest.mocked(fetchMyEnrolmentRequests).mockResolvedValue([REQUEST]);
      const onExplore = await renderList("enrolments");

      expect(
        await screen.findByText(
          "You have no enrolments yet. When a provider accepts one of your requests, it will appear here.",
        ),
      ).toBeOnTheScreen();
      await fireEvent.press(
        screen.getByRole("button", { name: "Explore activities" }),
      );
      expect(onExplore).toHaveBeenCalled();
    });

    it("shows an error for the enrolments", async () => {
      jest
        .mocked(fetchMyEnrolmentRequests)
        .mockRejectedValue(new Error("boom"));
      await renderList("enrolments");

      expect(
        await screen.findByText("Your enrolments could not be loaded."),
      ).toBeOnTheScreen();
    });
  });
});
