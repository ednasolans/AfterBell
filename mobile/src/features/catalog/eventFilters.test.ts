import { makeActivity } from "./testFixtures";
import { matchesEventFilters, NO_EVENT_FILTERS } from "./eventFilters";

const event = makeActivity({
  type: "event",
  eventType: "sport",
  startDate: "2099-07-01",
  endDate: "2099-07-10",
});

it("combines any selected type with an inclusive date overlap", () => {
  expect(
    matchesEventFilters(event, {
      types: ["sport", "leisure"],
      from: "2099-07-10",
      until: "2099-07-15",
    }),
  ).toBe(true);
  expect(
    matchesEventFilters(event, {
      types: ["sport"],
      from: null,
      until: "2099-07-01",
    }),
  ).toBe(true);
  expect(
    matchesEventFilters(event, {
      types: ["cultural"],
      from: "2099-07-05",
      until: "2099-07-05",
    }),
  ).toBe(false);
  expect(
    matchesEventFilters(event, {
      types: ["sport"],
      from: "2099-07-11",
      until: null,
    }),
  ).toBe(false);
  expect(
    matchesEventFilters(event, {
      types: ["sport"],
      from: null,
      until: "2099-06-30",
    }),
  ).toBe(false);
});

it("handles an inverted range and keeps legacy events visible when unfiltered", () => {
  expect(
    matchesEventFilters(event, {
      types: [],
      from: "2099-07-09",
      until: "2099-07-02",
    }),
  ).toBe(false);
  const legacy = { ...event, eventType: null, startDate: null, endDate: null };
  expect(matchesEventFilters(legacy, NO_EVENT_FILTERS)).toBe(true);
  expect(
    matchesEventFilters(legacy, { ...NO_EVENT_FILTERS, types: ["sport"] }),
  ).toBe(false);
  expect(
    matchesEventFilters(legacy, { ...NO_EVENT_FILTERS, from: "2099-07-01" }),
  ).toBe(false);
  expect(
    matchesEventFilters(legacy, { ...NO_EVENT_FILTERS, until: "2099-07-10" }),
  ).toBe(false);
});
