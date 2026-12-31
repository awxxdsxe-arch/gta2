// Lightweight fallback for traffic drivers leaving cars.
export function createExitDrivers() {
  const colliders = [];
  return {
    colliders,
    start() {},
    obstacles() {},
    update() {},
  };
}
