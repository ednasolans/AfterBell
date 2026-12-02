import Supercluster from "supercluster";

import { type Coordinates } from "@/lib/location";

import { type MapRegion, regionToBounds } from "./region";
import { type MapActivity } from "./types";

// What a point of the map has inside: only activities (whole_year and
// temporary), only events, or both. Each one has its own colour (#174).
export type MapMix = "activities" | "events" | "mixed";

// What the map draws:
// - single: one activity alone in its position
// - place: several activities at the same position (the same address). They
//   never separate, however close the map gets.
// - cluster: activities of nearby positions, grouped while the map is far
export type MapItem =
  | {
      kind: "single";
      key: string;
      coordinates: Coordinates;
      mix: MapMix;
      activity: MapActivity;
    }
  | {
      kind: "place";
      key: string;
      coordinates: Coordinates;
      mix: MapMix;
      activities: MapActivity[];
    }
  | {
      kind: "cluster";
      key: string;
      coordinates: Coordinates;
      mix: MapMix;
      count: number;
      clusterId: number;
    };

// A position of the map with every activity in it
type PlaceProps = { activities: MapActivity[] };
// What a cluster adds up from its places
type ClusterProps = { activityCount: number; eventCount: number };

export type ClusterIndex = Supercluster<PlaceProps, ClusterProps>;

// Size of a tile in the zoom levels of Supercluster (the web map standard)
const TILE_SIZE = 256;
// Distance, in Supercluster pixels (half a screen point on a phone), under
// which two positions are grouped: about the size of a marker
const CLUSTER_RADIUS = 80;
// From this zoom on (streets) positions are never grouped
export const CLUSTER_MAX_ZOOM = 16;

export function toMix(activityCount: number, eventCount: number): MapMix {
  if (eventCount === 0) {
    return "activities";
  }
  return activityCount === 0 ? "events" : "mixed";
}

function countByKind(activities: MapActivity[]): ClusterProps {
  const eventCount = activities.filter((a) => a.type === "event").length;
  return { activityCount: activities.length - eventCount, eventCount };
}

function positionKey({ latitude, longitude }: Coordinates): string {
  return `${latitude},${longitude}`;
}

// The activities grouped by position, in the order they came
function groupByPosition(activities: MapActivity[]): MapActivity[][] {
  const places = new Map<string, MapActivity[]>();
  for (const activity of activities) {
    const key = positionKey(activity.coordinates);
    places.set(key, [...(places.get(key) ?? []), activity]);
  }
  return [...places.values()];
}

// The index of the loaded activities. Build it once per load: then each
// movement of the map only reads it.
export function createClusterIndex(activities: MapActivity[]): ClusterIndex {
  const index: ClusterIndex = new Supercluster({
    radius: CLUSTER_RADIUS,
    maxZoom: CLUSTER_MAX_ZOOM,
    map: (props) => countByKind(props.activities),
    reduce: (total, props) => {
      total.activityCount += props.activityCount;
      total.eventCount += props.eventCount;
    },
  });
  index.load(
    groupByPosition(activities).map((place) => ({
      type: "Feature",
      properties: { activities: place },
      geometry: {
        type: "Point",
        // GeoJSON writes the longitude first
        coordinates: [
          place[0].coordinates.longitude,
          place[0].coordinates.latitude,
        ],
      },
    })),
  );
  return index;
}

// The zoom level of a region on a map `width` points wide
export function regionToZoom(region: MapRegion, width: number): number {
  return Math.log2((360 * width) / (TILE_SIZE * region.longitudeDelta));
}

// The region centred on a point at a zoom level, with the proportions of the
// current one, so the map keeps its shape
export function zoomToRegion(
  centre: Coordinates,
  zoom: number,
  current: MapRegion,
  width: number,
): MapRegion {
  const longitudeDelta = (360 * width) / (TILE_SIZE * 2 ** zoom);
  return {
    ...centre,
    longitudeDelta,
    latitudeDelta:
      current.latitudeDelta * (longitudeDelta / current.longitudeDelta),
  };
}

// Where the map goes when a cluster is tapped: the zoom at which it splits
export function clusterRegion(
  index: ClusterIndex,
  cluster: { clusterId: number; coordinates: Coordinates },
  current: MapRegion,
  width: number,
): MapRegion {
  const zoom = index.getClusterExpansionZoom(cluster.clusterId);
  return zoomToRegion(cluster.coordinates, zoom, current, width);
}

// What the map draws for a region: clusters, places and single activities
export function getMapItems(
  index: ClusterIndex,
  region: MapRegion,
  width: number,
): MapItem[] {
  const bounds = regionToBounds(region);
  const features = index.getClusters(
    [
      bounds.minLongitude,
      bounds.minLatitude,
      bounds.maxLongitude,
      bounds.maxLatitude,
    ],
    Math.floor(regionToZoom(region, width)),
  );
  return features.map((feature): MapItem => {
    const props = feature.properties;
    if ("cluster" in props) {
      // The centre of the positions of the cluster
      const [longitude, latitude] = feature.geometry.coordinates;
      return {
        kind: "cluster",
        key: `cluster-${props.cluster_id}`,
        coordinates: { latitude, longitude },
        mix: toMix(props.activityCount, props.eventCount),
        // point_count counts positions; a place can have several activities
        count: props.activityCount + props.eventCount,
        clusterId: props.cluster_id,
      };
    }
    const { activityCount, eventCount } = countByKind(props.activities);
    const mix = toMix(activityCount, eventCount);
    const [first] = props.activities;
    // The position of the activity itself: the one of Supercluster has float
    // errors (41.610000000000014)
    const coordinates = first.coordinates;
    if (props.activities.length === 1) {
      return {
        kind: "single",
        key: first.id,
        coordinates,
        mix,
        activity: first,
      };
    }
    return {
      kind: "place",
      key: `place-${positionKey(coordinates)}`,
      coordinates,
      mix,
      activities: props.activities,
    };
  });
}
