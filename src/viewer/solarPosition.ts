const radians = Math.PI / 180;
const dayMs = 86_400_000;

export function solarPosition(date: Date, latitude: number, longitude: number) {
  const year = date.getUTCFullYear();
  const yearStart = Date.UTC(year, 0, 1);
  const yearLength = (Date.UTC(year + 1, 0, 1) - yearStart) / dayMs;
  const gamma = 2 * Math.PI / yearLength * ((date.getTime() - yearStart) / dayMs - .5);
  const equationOfTime = 229.18 * (.000075 + .001868 * Math.cos(gamma) - .032077 * Math.sin(gamma)
    - .014615 * Math.cos(2 * gamma) - .040849 * Math.sin(2 * gamma));
  const declination = .006918 - .399912 * Math.cos(gamma) + .070257 * Math.sin(gamma)
    - .006758 * Math.cos(2 * gamma) + .000907 * Math.sin(2 * gamma)
    - .002697 * Math.cos(3 * gamma) + .00148 * Math.sin(3 * gamma);
  const minutes = date.getUTCHours() * 60 + date.getUTCMinutes() + date.getUTCSeconds() / 60;
  const hourAngle = (minutes / 4 + equationOfTime / 4 + longitude - 180) * radians;
  const lat = latitude * radians;
  const east = -Math.cos(declination) * Math.sin(hourAngle);
  const north = Math.cos(lat) * Math.sin(declination) - Math.sin(lat) * Math.cos(declination) * Math.cos(hourAngle);
  const up = Math.sin(lat) * Math.sin(declination) + Math.cos(lat) * Math.cos(declination) * Math.cos(hourAngle);
  return {
    azimuth: (Math.atan2(east, north) / radians + 360) % 360,
    elevation: Math.asin(Math.max(-1, Math.min(1, up))) / radians,
  };
}

export function modelSunDirection(azimuth: number, elevation: number, modelNorth: number): [number, number, number] {
  const angle = (azimuth + modelNorth) * radians;
  const height = elevation * radians;
  return [Math.sin(angle) * Math.cos(height), Math.sin(height), -Math.cos(angle) * Math.cos(height)];
}
