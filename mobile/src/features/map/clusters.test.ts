import {
  CLUSTER_MAX_ZOOM,
  clusterRegion,
  createClusterIndex,
  getMapItems,
  regionToZoom,
  toMix,
  zoomToRegion,
} from "./clusters";
import { type MapRegion } from "./region";
import { MAP_ACTIVITY, MAP_EVENT } from "./testFixtures";
import { type MapActivity } from "./types";

// A phone screen, in points
const WIDTH = 400;

// The width of the region (in degrees of longitude) that shows a zoom level
function regionAtZoom(zoom: number, centre = MAP_ACTIVITY.coordinates) {
  const longitudeDelta = (360 * WIDTH) / (256 * 2 ** zoom);
  return { ...centre, longitudeDelta, latitudeDelta: longitudeDelta };
}

// Far away (the whole province) and close (a few streets)
const FAR: MapRegion = regionAtZoom(9);
// Between MAP_ACTIVITY and MAP_EVENT, 0.01° (about 1 km) apart
const CLOSE: MapRegion = regionAtZoom(CLUSTER_MAX_ZOOM - 1, {
  latitude: 41.615,
  longitude: 0.625,
});

function activityAt(id: string, latitude: number, longitude: number) {
  return { ...MAP_ACTIVITY, id, coordinates: { latitude, longitude } };
}

// The same address as MAP_ACTIVITY
const SAME_PLACE: MapActivity = { ...MAP_ACTIVITY, id: "activity-2" };
const SAME_PLACE_EVENT: MapActivity = {
  ...MAP_EVENT,
  coordinates: MAP_ACTIVITY.coordinates,
};

describe("toMix", () => {
  it.each([
    [3, 0, "activities"],
    [0, 2, "events"],
    [1, 1, "mixed"],
  ])("%i activities and %i events are %s", (activities, events, mix) => {
    expect(toMix(activities, events)).toBe(mix);
  });
});

describe("regionToZoom and zoomToRegion", () => {
  it("are the inverse of each other", () => {
    expect(regionToZoom(regionAtZoom(12), WIDTH)).toBeCloseTo(12);
  });

  it("zooms in on a point keeping the shape of the map", () => {
    const current = { ...FAR, latitudeDelta: FAR.longitudeDelta * 2 };
    const region = zoomToRegion(MAP_EVENT.coordinates, 10, current, WIDTH);

    expect(region.latitude).toBe(MAP_EVENT.coordinates.latitude);
    expect(region.longitude).toBe(MAP_EVENT.coordinates.longitude);
    expect(region.longitudeDelta).toBeCloseTo(FAR.longitudeDelta / 2);
    expect(region.latitudeDelta).toBeCloseTo(region.longitudeDelta * 2);
  });
});

describe("getMapItems", () => {
  it("returns nothing without activities", () => {
    expect(getMapItems(createClusterIndex([]), FAR, WIDTH)).toEqual([]);
  });

  it("groups nearby activities when the map is far", () => {
    const index = createClusterIndex([MAP_ACTIVITY, MAP_EVENT]);

    const [cluster, ...rest] = getMapItems(index, FAR, WIDTH);

    expect(rest).toEqual([]);
    expect(cluster).toMatchObject({ kind: "cluster", count: 2, mix: "mixed" });
  });

  it("separates them when the map gets close", () => {
    const index = createClusterIndex([MAP_ACTIVITY, MAP_EVENT]);

    const items = getMapItems(index, CLOSE, WIDTH);

    expect(items).toEqual(
      expect.arrayContaining([
        {
          kind: "single",
          key: MAP_ACTIVITY.id,
          coordinates: MAP_ACTIVITY.coordinates,
          mix: "activities",
          activity: MAP_ACTIVITY,
        },
        {
          kind: "single",
          key: MAP_EVENT.id,
          coordinates: MAP_EVENT.coordinates,
          mix: "events",
          activity: MAP_EVENT,
        },
      ]),
    );
    expect(items).toHaveLength(2);
  });

  it("splits a big group into smaller ones step by step", () => {
    // Two towns 0.3° apart, with two streets each
    const activities = [
      activityAt("a", 41.6, 0.6),
      activityAt("b", 41.6, 0.61),
      activityAt("c", 41.6, 0.9),
      activityAt("d", 41.6, 0.91),
    ];
    const index = createClusterIndex(activities);
    const centre = { latitude: 41.6, longitude: 0.75 };

    const far = getMapItems(index, regionAtZoom(6, centre), WIDTH);
    const middle = getMapItems(index, regionAtZoom(10, centre), WIDTH);
    // Close to the first town: its two streets are separate
    const close = getMapItems(
      index,
      regionAtZoom(13, { latitude: 41.6, longitude: 0.605 }),
      WIDTH,
    );

    expect(far.map((item) => item.kind === "cluster" && item.count)).toEqual([
      4,
    ]);
    expect(middle.map((item) => item.kind === "cluster" && item.count)).toEqual(
      [2, 2],
    );
    expect(close.map((item) => item.kind === "single" && item.key)).toEqual([
      "a",
      "b",
    ]);
  });

  it("counts every activity of a place in its cluster", () => {
    const index = createClusterIndex([MAP_ACTIVITY, SAME_PLACE, MAP_EVENT]);

    const [cluster] = getMapItems(index, FAR, WIDTH);

    expect(cluster).toMatchObject({ kind: "cluster", count: 3 });
  });

  it("keeps the activities of the same address together, however close", () => {
    const index = createClusterIndex([MAP_ACTIVITY, SAME_PLACE]);

    const items = getMapItems(index, regionAtZoom(20), WIDTH);

    expect(items).toEqual([
      {
        kind: "place",
        key: `place-${MAP_ACTIVITY.coordinates.latitude},${MAP_ACTIVITY.coordinates.longitude}`,
        coordinates: MAP_ACTIVITY.coordinates,
        mix: "activities",
        activities: [MAP_ACTIVITY, SAME_PLACE],
      },
    ]);
  });

  it("marks a place with activities and events as mixed", () => {
    const index = createClusterIndex([MAP_ACTIVITY, SAME_PLACE_EVENT]);

    const [place] = getMapItems(index, CLOSE, WIDTH);

    expect(place).toMatchObject({ kind: "place", mix: "mixed" });
  });

  it("marks a group of events only as events", () => {
    const index = createClusterIndex([
      MAP_EVENT,
      { ...MAP_EVENT, id: "event-2", coordinates: MAP_ACTIVITY.coordinates },
    ]);

    const [cluster] = getMapItems(index, FAR, WIDTH);

    expect(cluster).toMatchObject({ kind: "cluster", mix: "events" });
  });

  it("leaves out the activities outside the region", () => {
    const far = activityAt("far", 40, -3);
    const index = createClusterIndex([MAP_ACTIVITY, far]);

    const items = getMapItems(index, CLOSE, WIDTH);

    expect(items.map((item) => item.key)).toEqual([MAP_ACTIVITY.id]);
  });
});

describe("clusterRegion", () => {
  it("zooms in on the cluster until it splits", () => {
    const index = createClusterIndex([MAP_ACTIVITY, MAP_EVENT]);
    const [cluster] = getMapItems(index, FAR, WIDTH);
    if (cluster.kind !== "cluster") {
      throw new Error("Expected a cluster");
    }

    const region = clusterRegion(index, cluster, FAR, WIDTH);

    expect(region.latitude).toBe(cluster.coordinates.latitude);
    expect(region.longitude).toBe(cluster.coordinates.longitude);
    const split = getMapItems(index, region, WIDTH);
    expect(split.map((item) => item.kind)).toEqual(["single", "single"]);
  });
});
