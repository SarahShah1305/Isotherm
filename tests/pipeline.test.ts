import { describe, it, expect } from 'vitest';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { listVerticals } from '../src/core/verticals.js';
import { generateBrief } from '../src/core/pipeline.js';
import { MockProvider } from '../src/fortyguard/mock.js';
describe('pipeline and verticals', () => {
  it('loads a new vertical from a YAML file only', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'isotherm-'));
    try {
      await writeFile(
        join(dir, 'custom.yaml'),
        'id: custom\ndisplayName: Custom\nthresholdC: 29\nsensitiveHours: [12]\ntone: Clear\nrecommendations: [Review shade]\nemailSubject: Hi\n',
      );
      expect((await listVerticals(dir))[0]?.id).toBe('custom');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
  it('generates deterministic, cited statistics for the sample window', async () => {
    const b = await generateBrief(
      { companyName: 'Test Co', vertical: 'logistics' },
      new MockProvider(),
    );
    expect(b.insights[0]?.value).toBe(29.4);
    expect(b.insights[0]?.provenanceIds).toHaveLength(1);
    expect(b.insights.map((insight) => insight.id)).toContain(
      'mean-temperature',
    );
    expect(
      b.insights.find((insight) => insight.id === 'samples-at-threshold')
        ?.value,
    ).toBe(0);
    expect(
      b.insights.find((insight) => insight.id === 'mean-temperature')
        ?.provenanceIds,
    ).toHaveLength(12);
    expect(b.sites[0]?.readings).toHaveLength(12);
    expect(b.narrative).toContain('not real-world observations');
  });
});
