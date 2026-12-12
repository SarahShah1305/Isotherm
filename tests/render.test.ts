import { describe, it, expect } from 'vitest';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { generateBrief } from '../src/core/pipeline.js';
import { MockProvider } from '../src/fortyguard/mock.js';
import { renderBrief } from '../src/render/brief.js';
describe('brief renderer', () => {
  it('explains the hourly window, retrieval time, analysis, and provenance', async () => {
    const d = await mkdtemp(join(tmpdir(), 'isotherm-'));
    try {
      const b = await generateBrief(
        { companyName: 'Sample Co', vertical: 'logistics' },
        new MockProvider(),
      );
      const paths = await renderBrief(b, d);
      const html = await readFile(paths.htmlPath, 'utf8');
      const email = await readFile(paths.emailPath, 'utf8');
      expect(html).toContain('Data sources');
      expect(html).toContain('polyline');
      expect(html.match(/class="chart-panel/g)).toHaveLength(3);
      expect(html).toContain('Hourly temperature profile');
      expect(html).toContain('Temperature range');
      expect(html).toContain('Threshold samples');
      expect(html).toContain('threshold-chart');
      expect(html).toContain('not found by company search');
      expect(html).toContain('12 hourly samples across 11 hours');
      expect(html).toContain('Sample time (UTC)');
      expect(html).toContain('Threshold samples');
      expect(html).toContain('Overall mean');
      expect(html).toContain('Inspect readings and provenance');
      expect(html).toContain('--page:#f4f6fa');
      expect(html).toContain('color-scheme:light');
      expect(html).not.toContain('prefers-color-scheme:dark');
      expect(html).toContain('class="aurora aurora-hero" aria-hidden="true"');
      expect(html).toContain('h2:after');
      expect(html).toContain('stroke-width:1.8');
      expect(html).toContain('font-size:7px');
      expect(html).toContain(b.insights[0]!.provenanceIds[0]!);
      expect(html).toContain('not dates when these temperatures were observed');
      expect(email).toContain(b.insights[0]!.provenanceIds[0]!);
      expect(email).toContain('Draft only');
    } finally {
      await rm(d, { recursive: true, force: true });
    }
  });
  it('adds a cited comparison when multiple sites are included', async () => {
    const d = await mkdtemp(join(tmpdir(), 'isotherm-'));
    try {
      const brief = await generateBrief(
        {
          companyName: 'Sample Co',
          vertical: 'logistics',
          sites: [
            { name: 'Seattle', lat: 47.6062, lon: -122.3321, inferred: false },
            { name: 'Tacoma', lat: 47.2529, lon: -122.4443, inferred: false },
          ],
        },
        new MockProvider(),
      );
      const { htmlPath } = await renderBrief(brief, d);
      const html = await readFile(htmlPath, 'utf8');
      expect(html).toContain('LOCATION COMPARISON');
      expect(html).toContain('Seattle');
      expect(html).toContain('Tacoma');
      expect(html).toContain('mean gap');
      expect(html).toContain('site-mean-chart');
      expect(html.match(/class="chart-panel/g)).toHaveLength(3);
      expect(html.match(/<polyline/g)).toHaveLength(2);
      expect(html).toContain('Hourly temperature profile for Seattle, Tacoma');
      expect(html).toContain(brief.sites[0]!.readings[0]!.provenance.requestId);
    } finally {
      await rm(d, { recursive: true, force: true });
    }
  });
});
