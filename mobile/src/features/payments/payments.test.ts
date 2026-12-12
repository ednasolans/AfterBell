import { supabase } from "@/lib/supabase";

import { createPaymentIntent } from "./api/createPaymentIntent";
import { PaymentError, toPaymentErrorMessage } from "./paymentErrors";

jest.mock("@/lib/supabase", () => ({
  supabase: { functions: { invoke: jest.fn() } },
}));
jest.mock("@stripe/stripe-react-native", () => ({
  initPaymentSheet: jest.fn(),
  presentPaymentSheet: jest.fn(),
  PaymentSheetError: { Canceled: "Canceled", Failed: "Failed" },
}));
jest.mock("expo-linking", () => ({
  createURL: (path: string) => `afterbell://${path}`,
}));

const invoke = jest.mocked(supabase.functions.invoke);

function functionError(body: unknown) {
  return { context: { json: () => Promise.resolve(body) } };
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("createPaymentIntent", () => {
  it("asks the Edge Function for the payment of the enrolment", async () => {
    const details = {
      clientSecret: "pi_1_secret",
      amountCents: 3000,
      currency: "eur",
      pricePeriod: "per_month",
    };
    invoke.mockResolvedValue({ data: details, error: null } as never);

    await expect(createPaymentIntent("r1")).resolves.toEqual(details);
    expect(invoke).toHaveBeenCalledWith("create-payment-intent", {
      body: { enrolmentRequestId: "r1" },
    });
  });

  it("keeps the error code of the function", async () => {
    invoke.mockResolvedValue({
      data: null,
      error: functionError({ error: "already_paid" }),
    } as never);

    await expect(createPaymentIntent("r1")).rejects.toMatchObject({
      code: "already_paid",
    });
  });

  it.each([
    ["the body has no code", functionError({})],
    ["the body is not JSON", { context: { json: () => Promise.reject() } }],
    ["the error has no response", new Error("Failed to fetch")],
  ])("has no code when %s", async (_, error) => {
    invoke.mockResolvedValue({ data: null, error } as never);
    await expect(createPaymentIntent("r1")).rejects.toMatchObject({
      code: undefined,
    });
  });

  it("fails when the answer has no client secret", async () => {
    invoke.mockResolvedValue({ data: {}, error: null } as never);
    await expect(createPaymentIntent("r1")).rejects.toBeInstanceOf(
      PaymentError,
    );
  });
});

describe("toPaymentErrorMessage", () => {
  it.each([
    ["already_paid", "This enrolment is already paid"],
    ["not_accepted", "Only accepted enrolments can be paid"],
    ["not_available", "This activity is no longer available."],
    ["payment_in_progress", "A payment for this enrolment is being processed"],
    ["free_activity", "This activity is free"],
    ["stripe_error", "The payment could not be completed. Please try again."],
    [undefined, "The payment could not be completed. Please try again."],
  ])("explains %s", (code, message) => {
    expect(toPaymentErrorMessage(new PaymentError(code))).toBe(message);
  });

  it("uses the general message for other errors", () => {
    expect(toPaymentErrorMessage(new Error("Network request failed"))).toBe(
      "The payment could not be completed. Please try again.",
    );
  });

  it("is empty without an error", () => {
    expect(toPaymentErrorMessage(null)).toBeNull();
  });

  it("refreshes the list only when it is out of date", () => {
    expect(new PaymentError("already_paid").refreshesList).toBe(true);
    expect(new PaymentError("payment_in_progress").refreshesList).toBe(true);
    expect(new PaymentError("not_available").refreshesList).toBe(false);
    expect(new PaymentError(undefined).refreshesList).toBe(false);
  });
});

// The publishable key is read when the module loads
function loadPaymentSheet(key: string | undefined) {
  const previous = process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY;
  if (key === undefined) delete process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY;
  else process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY = key;
  let loaded: {
    sheet: typeof import("./paymentSheet");
    stripe: typeof import("@stripe/stripe-react-native");
  } | null = null;
  jest.isolateModules(() => {
    loaded = {
      sheet: require("./paymentSheet"),
      stripe: require("@stripe/stripe-react-native"),
    };
  });
  process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY = previous;
  return loaded!;
}

describe("openPaymentSheet", () => {
  let warn: jest.SpyInstance;
  beforeEach(() => {
    warn = jest.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    warn.mockRestore();
  });

  it("opens the sheet with the PaymentIntent and says when it is paid", async () => {
    const { sheet, stripe } = loadPaymentSheet("pk_test_1");
    jest.mocked(stripe.initPaymentSheet).mockResolvedValue({} as never);
    jest.mocked(stripe.presentPaymentSheet).mockResolvedValue({} as never);

    await expect(sheet.openPaymentSheet("pi_1_secret")).resolves.toBe("paid");
    expect(stripe.initPaymentSheet).toHaveBeenCalledWith({
      merchantDisplayName: "AfterBell",
      paymentIntentClientSecret: "pi_1_secret",
      returnURL: "afterbell://stripe-redirect",
    });
  });

  it("says when the family closes it without paying", async () => {
    const { sheet, stripe } = loadPaymentSheet("pk_test_1");
    jest.mocked(stripe.initPaymentSheet).mockResolvedValue({} as never);
    jest.mocked(stripe.presentPaymentSheet).mockResolvedValue({
      error: { code: "Canceled", message: "Canceled" },
    } as never);

    await expect(sheet.openPaymentSheet("pi_1_secret")).resolves.toBe(
      "cancelled",
    );
  });

  it("fails when Stripe fails", async () => {
    const { sheet, stripe } = loadPaymentSheet("pk_test_1");
    jest.mocked(stripe.initPaymentSheet).mockResolvedValue({} as never);
    jest.mocked(stripe.presentPaymentSheet).mockResolvedValue({
      error: { code: "Failed", message: "Failed" },
    } as never);

    await expect(sheet.openPaymentSheet("pi_1_secret")).rejects.toMatchObject({
      code: "payment_failed",
    });
    expect(warn).toHaveBeenCalledWith(
      "Stripe presentPaymentSheet failed: Failed Failed",
    );
  });

  it("fails when the sheet cannot be prepared", async () => {
    const { sheet, stripe } = loadPaymentSheet("pk_test_1");
    jest.mocked(stripe.initPaymentSheet).mockResolvedValue({
      error: { code: "Failed", message: "Invalid client secret" },
    } as never);

    await expect(sheet.openPaymentSheet("pi_1_secret")).rejects.toMatchObject({
      code: "payment_failed",
    });
    expect(stripe.presentPaymentSheet).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(
      "Stripe initPaymentSheet failed: Failed Invalid client secret",
    );
  });

  it("fails without a publishable key", async () => {
    const { sheet, stripe } = loadPaymentSheet(undefined);

    await expect(sheet.openPaymentSheet("pi_1_secret")).rejects.toMatchObject({
      code: "stripe_not_configured",
    });
    expect(stripe.initPaymentSheet).not.toHaveBeenCalled();
  });
});
