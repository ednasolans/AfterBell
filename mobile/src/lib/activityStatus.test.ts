import { tr } from "@/lib/i18n/i18n";
import {
  ACTIVITY_STATUS_LABEL_KEYS,
  ACTIVITY_STATUSES,
} from "@/lib/activityStatus";

describe("activity statuses", () => {
  it("match the values of the database CHECK constraint", () => {
    expect(ACTIVITY_STATUSES).toEqual(["draft", "published"]);
  });

  it("have a label for every status", () => {
    expect(
      Object.fromEntries(
        Object.entries(ACTIVITY_STATUS_LABEL_KEYS).map(([status, key]) => [
          status,
          tr(key),
        ]),
      ),
    ).toEqual({
      draft: "Draft",
      published: "Published",
    });
  });
});
