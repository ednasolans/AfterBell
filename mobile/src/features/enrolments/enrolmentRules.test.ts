import {
  activeRequestsFor,
  formatNameList,
  formatPlaces,
  formatProfileAge,
  getAvailability,
  getEnrolmentState,
  getPaymentState,
  isActiveStatus,
  isEnrolment,
  isFullActivity,
  profilesThatCanAsk,
} from "./enrolmentRules";
import { type EnrolmentRequest } from "./types";

const TODAY = "2027-07-15";
const OPEN = { endDate: null, maxParticipants: 10 };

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
  message: null,
  status: "pending",
  createdAt: "2027-07-01T10:00:00Z",
  paidAt: null,
};

describe("getAvailability", () => {
  it("is available with free places", () => {
    expect(getAvailability(OPEN, 3, TODAY)).toBe("available");
  });

  it("is full when every place is taken", () => {
    expect(getAvailability(OPEN, 10, TODAY)).toBe("full");
  });

  it("is never full without a limit", () => {
    expect(
      getAvailability({ ...OPEN, maxParticipants: null }, 500, TODAY),
    ).toBe("available");
  });

  it("is available when the places could not be read", () => {
    expect(getAvailability(OPEN, null, TODAY)).toBe("available");
  });

  it("is finished from the day after the end date", () => {
    expect(getAvailability({ ...OPEN, endDate: "2027-07-14" }, 0, TODAY)).toBe(
      "finished",
    );
    expect(getAvailability({ ...OPEN, endDate: TODAY }, 0, TODAY)).toBe(
      "available",
    );
  });
});

describe("isActiveStatus", () => {
  it.each([
    ["pending", true],
    ["accepted", true],
    ["rejected", false],
    ["cancelled", false],
  ] as const)("%s is active: %s", (status, expected) => {
    expect(isActiveStatus(status)).toBe(expected);
  });
});

describe("requests of an activity", () => {
  const requests: EnrolmentRequest[] = [
    REQUEST,
    { ...REQUEST, id: "r2", familyProfileId: "pau", status: "rejected" },
    { ...REQUEST, id: "r3", activityId: "a2", familyProfileId: "marc" },
  ];
  const profiles = [
    { id: "anna", firstName: "Anna" },
    { id: "pau", firstName: "Pau" },
    { id: "marc", firstName: "Marc" },
  ];

  it("keeps the active requests of that activity", () => {
    expect(activeRequestsFor(requests, "a1").map((r) => r.id)).toEqual(["r1"]);
  });

  it("lets ask the profiles without an active request for it", () => {
    expect(
      profilesThatCanAsk(profiles, requests, "a1").map((p) => p.id),
    ).toEqual(["pau", "marc"]);
  });
});

describe("places of an activity", () => {
  it("shows the places taken against the maximum", () => {
    expect(formatPlaces({ takenPlaces: 8, maxParticipants: 12 })).toBe(
      "8 / 12",
    );
  });

  it("shows the places taken of an activity without limit", () => {
    expect(formatPlaces({ takenPlaces: 3, maxParticipants: null })).toBe(
      "3 (no limit)",
    );
  });

  it("is full when no place is left, never without limit", () => {
    expect(isFullActivity({ availablePlaces: 0 })).toBe(true);
    expect(isFullActivity({ availablePlaces: 2 })).toBe(false);
    expect(isFullActivity({ availablePlaces: null })).toBe(false);
  });
});

describe("formatProfileAge", () => {
  it.each([
    [8, "8 years old"],
    [0, "0 years old"],
  ])("shows %s as %s", (familyProfileAge, label) => {
    expect(formatProfileAge({ familyProfileAge })).toBe(label);
  });
});

describe("formatNameList", () => {
  it.each([
    [[], ""],
    [["Anna"], "Anna"],
    [["Anna", "Pau"], "Anna and Pau"],
    [["Anna", "Pau", "Marc"], "Anna, Pau and Marc"],
  ])("joins %j as %s", (names, text) => {
    expect(formatNameList(names)).toBe(text);
  });
});

describe("getPaymentState", () => {
  const ACCEPTED = { ...REQUEST, status: "accepted" as const };

  it.each([
    ["an accepted request with a price", ACCEPTED, "payable"],
    ["a paid request", { ...ACCEPTED, paidAt: "2027-07-03T10:00:00Z" }, "paid"],
    [
      "an accepted request of a free activity",
      { ...ACCEPTED, activityPrice: 0 },
      "free",
    ],
    ["a request that is not accepted yet", REQUEST, "none"],
    ["a rejected request", { ...REQUEST, status: "rejected" as const }, "none"],
    [
      "an activity that is no longer available",
      { ...ACCEPTED, activityAvailable: false },
      "none",
    ],
    [
      "a paid request of an activity that is no longer available",
      { ...ACCEPTED, activityAvailable: false, paidAt: "2027-07-03T10:00:00Z" },
      "paid",
    ],
  ])("%s", (_, request, state) => {
    expect(getPaymentState(request)).toBe(state);
  });
});

describe("isEnrolment", () => {
  it.each([
    ["accepted", true],
    ["pending", false],
    ["rejected", false],
    ["cancelled", false],
  ] as const)("a %s request is an enrolment: %s", (status, expected) => {
    expect(isEnrolment({ status })).toBe(expected);
  });
});

describe("getEnrolmentState", () => {
  const ENROLMENT = { ...REQUEST, status: "accepted" as const };
  const PAID = { ...ENROLMENT, paidAt: "2027-07-03T10:00:00Z" };

  it.each([
    ["an accepted request that is not paid", ENROLMENT, "pending_payment"],
    ["a paid enrolment", PAID, "active"],
    ["a free activity", { ...ENROLMENT, activityPrice: 0 }, "active"],
    [
      "a paid enrolment that ends today",
      { ...PAID, activityEndDate: TODAY },
      "active",
    ],
    [
      "a paid enrolment that ended yesterday",
      { ...PAID, activityEndDate: "2027-07-14" },
      "expired",
    ],
    [
      "an unpaid enrolment of an activity that has ended",
      { ...ENROLMENT, activityEndDate: "2027-07-14" },
      "expired",
    ],
    ["a whole-year activity", { ...PAID, activityEndDate: null }, "active"],
  ])("%s", (_, request, state) => {
    expect(getEnrolmentState(request, TODAY)).toBe(state);
  });

  it("does not change the request", () => {
    const request = { ...PAID };
    getEnrolmentState(request, TODAY);
    expect(request).toEqual(PAID);
  });
});
