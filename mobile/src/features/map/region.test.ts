import {
  DEFAULT_REGION,
  NEARBY_DELTA,
  regionAround,
  regionToBounds,
} from "./region";

describe("regionAround", () => {
  it("centres a small area on the point", () => {
    expect(regionAround({ latitude: 41.6, longitude: 0.62 })).toEqual({
      latitude: 41.6,
      longitude: 0.62,
      latitudeDelta: NEARBY_DELTA,
      longitudeDelta: NEARBY_DELTA,
    });
  });
});

describe("regionToBounds", () => {
  it("gives the south-west and north-east corners", () => {
    expect(
      regionToBounds({
        latitude: 41.6,
        longitude: 0.6,
        latitudeDelta: 0.2,
        longitudeDelta: 0.4,
      }),
    ).toEqual({
      minLongitude: 0.4,
      minLatitude: 41.5,
      maxLongitude: 0.8,
      maxLatitude: 41.7,
    });
  });

  it("rounds outwards, so the area is never smaller than the screen", () => {
    expect(
      regionToBounds({
        latitude: 41.60049,
        longitude: 0.62049,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      }),
    ).toEqual({
      minLongitude: 0.615,
      minLatitude: 41.595,
      maxLongitude: 0.626,
      maxLatitude: 41.606,
    });
  });

  it("gives the same corners when the map moves a few metres", () => {
    const region = { ...DEFAULT_REGION, latitude: 41.38741 };
    const moved = { ...DEFAULT_REGION, latitude: 41.38742 };
    expect(regionToBounds(moved)).toEqual(regionToBounds(region));
  });

  it("keeps the corners inside the world when zoomed out", () => {
    expect(
      regionToBounds({
        latitude: 0,
        longitude: 0,
        latitudeDelta: 250,
        longitudeDelta: 500,
      }),
    ).toEqual({
      minLongitude: -180,
      minLatitude: -90,
      maxLongitude: 180,
      maxLatitude: 90,
    });
  });
});
