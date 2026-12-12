import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { ReadingSchema, type Reading, type Site } from '../core/types.js';
import type { TemperatureProvider } from './provider.js';
interface Fixture {
  sites: Array<{ name: string; lat: number; lon: number; hourly: number[] }>;
}
export class MockProvider implements TemperatureProvider {
  readonly name = 'mock' as const;
  private fixture: Promise<Fixture>;
  constructor(path = 'fixtures/seattle-logistics.json') {
    this.fixture = readFile(path, 'utf8').then((x) => JSON.parse(x) as Fixture);
  }
  async hourly(site: Site): Promise<Reading[]> {
    const f = await this.fixture;
    const distanceKm = (lat: number, lon: number) => {
      const rad = (n: number) => (n * Math.PI) / 180;
      const dLat = rad(lat - site.lat),
        dLon = rad(lon - site.lon);
      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(rad(site.lat)) * Math.cos(rad(lat)) * Math.sin(dLon / 2) ** 2;
      return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    };
    const match = f.sites
      .map((candidate) => ({
        candidate,
        distance: distanceKm(candidate.lat, candidate.lon),
      }))
      .sort((a, b) => a.distance - b.distance)[0];
    if (!match || match.distance > 60)
      throw new Error(
        `MockProvider has no fixture near ${site.name} (${site.lat}, ${site.lon}). Its sample data only covers the Seattle–Tacoma area. Use a nearby fixture location or wait for live FortyGuard support.`,
      );
    const fetchedAt = new Date().toISOString();
    const latestTimestamp = Date.now();
    const requestId = randomUUID();
    return match.candidate.hourly.map((temperatureC, i) =>
      ReadingSchema.parse({
        siteName: site.name,
        timestamp: new Date(
          latestTimestamp - (match.candidate.hourly.length - 1 - i) * 3600000,
        ).toISOString(),
        temperatureC,
        provenance: {
          id: `${requestId}-${i}`,
          source: 'mock',
          requestId,
          fetchedAt,
          endpoint: 'fixture:hourly',
          params: {
            lat: site.lat,
            lon: site.lon,
            hour: i,
            fixtureSite: match.candidate.name,
            distanceKm: Math.round(match.distance),
          },
          cached: false,
        },
      }),
    );
  }
  async current(site: Site): Promise<Reading> {
    const readings = await this.hourly(site);
    return readings[0]!;
  }
}
