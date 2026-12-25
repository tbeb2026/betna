export type Coordinate = { latitude: number; longitude: number };

export function normalizeCoordinate(input: number): number {
  return Number(input.toFixed(6));
}

export function coordinatesFromProperty(property: Record<string, unknown>): {
  public: Coordinate;
  exact: Coordinate;
} {
  const numberValue = (value: unknown, fallback: number) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? normalizeCoordinate(parsed) : fallback;
  };
  return {
    public: {
      latitude: numberValue(property.publicLatitude, 0),
      longitude: numberValue(property.publicLongitude, 0),
    },
    exact: {
      latitude: numberValue(property.exactLatitude, 0),
      longitude: numberValue(property.exactLongitude, 0),
    },
  };
}
