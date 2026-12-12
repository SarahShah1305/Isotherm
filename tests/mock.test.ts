import { describe, it, expect } from 'vitest';
import { MockProvider } from '../src/fortyguard/mock.js';
describe('MockProvider', () => {
  it('returns validated hourly readings with provenance in a past 11-hour display window', async () => {
    const rows = await new MockProvider().hourly({
      name: 'Seattle Distribution Hub',
      lat: 47.6062,
      lon: -122.3321,
      inferred: false,
    });
    expect(rows.length).toBe(12);
    expect(rows[0]?.provenance.source).toBe('mock');
    expect(rows[0]?.temperatureC).toBe(18.2);
    const start = Date.parse(rows[0]!.timestamp),
      end = Date.parse(rows.at(-1)!.timestamp);
    expect(end).toBeLessThanOrEqual(Date.now());
    expect(end - start).toBe(11 * 60 * 60 * 1000);
  });
  it('refuses to present Seattle fixture readings as another country', async () => {
    await expect(
      new MockProvider().hourly({
        name: 'Dubai Office',
        lat: 25.2048,
        lon: 55.2708,
        inferred: false,
      }),
    ).rejects.toThrow('only covers the Seattle–Tacoma area');
  });
});
