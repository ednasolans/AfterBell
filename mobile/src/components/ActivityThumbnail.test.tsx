import { render, screen } from "@testing-library/react-native";

import { ACTIVITY_IMAGES } from "@/lib/activityVisuals";

import { ActivityThumbnail } from "./ActivityThumbnail";

jest.mock("@/lib/photoStorage", () => ({
  photoUrl: (bucket: string, path: string) => `https://cdn/${bucket}/${path}`,
}));

const GREY = { filter: [{ grayscale: 1 }] };

function thumbnail() {
  return screen.getByTestId("activity-thumbnail");
}

describe("ActivityThumbnail", () => {
  it("shows the photo chosen by the provider", async () => {
    await render(
      <ActivityThumbnail category="art" photoPath="provider-1/photo.jpg" />,
    );

    expect(thumbnail().props.source).toEqual([
      { uri: "https://cdn/activity-photos/provider-1/photo.jpg" },
    ]);
    expect(thumbnail().parent).not.toHaveStyle(GREY);
  });

  it("shows the image of the category when there is no photo", async () => {
    await render(<ActivityThumbnail category="art" photoPath={null} />);

    expect(thumbnail().props.source).toEqual([{ uri: ACTIVITY_IMAGES.art }]);
  });

  it("turns grey for an activity that is no longer available", async () => {
    await render(<ActivityThumbnail category="art" photoPath={null} greyed />);

    expect(thumbnail().parent).toHaveStyle(GREY);
  });
});
