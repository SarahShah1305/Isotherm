import {
  BriefSchema,
  ProspectSchema,
  type Brief,
  type Insight,
  type Prospect,
} from './types.js';
import { loadVertical } from './verticals.js';
import type { TemperatureProvider } from '../fortyguard/provider.js';
import { groundedNarrative } from './grounding.js';
import { StubProvider } from '../llm/stub.js';

export async function generateBrief(
  input: Prospect,
  provider: TemperatureProvider,
): Promise<Brief> {
  const prospect = ProspectSchema.parse(input);
  const vertical = await loadVertical(prospect.vertical);
  const sites = prospect.sites?.length
    ? prospect.sites
    : [
        {
          name: 'Seattle Distribution Hub (sample fixture)',
          lat: 47.6062,
          lon: -122.3321,
          inferred: true,
        },
      ];
  const siteData = await Promise.all(
    sites.map(async (site) => ({
      name: site.name,
      inferred: site.inferred,
      readings: await provider.hourly(site),
    })),
  );
  const allReadings = siteData.flatMap((site) => site.readings);
  if (allReadings.length === 0)
    throw new Error('No temperature readings were returned for this brief.');

  const hottest = allReadings.reduce((a, b) =>
    b.temperatureC > a.temperatureC ? b : a,
  );
  const coolest = allReadings.reduce((a, b) =>
    b.temperatureC < a.temperatureC ? b : a,
  );
  const average =
    allReadings.reduce((sum, reading) => sum + reading.temperatureC, 0) /
    allReadings.length;
  const aboveThreshold = allReadings.filter(
    (reading) => reading.temperatureC >= vertical.thresholdC,
  );
  const allSourceIds = allReadings.map((reading) => reading.provenance.id);

  const insights: Insight[] = [
    {
      id: 'peak-temperature',
      label: 'Highest sampled temperature',
      value: hottest.temperatureC,
      unit: '°C',
      description: `Highest sampled temperature at ${hottest.siteName}`,
      provenanceIds: [hottest.provenance.id],
    },
    {
      id: 'coolest-temperature',
      label: 'Lowest sampled temperature',
      value: coolest.temperatureC,
      unit: '°C',
      description: `Lowest sampled temperature at ${coolest.siteName}`,
      provenanceIds: [coolest.provenance.id],
    },
    {
      id: 'mean-temperature',
      label: 'Mean across sampled readings',
      value: Number(average.toFixed(1)),
      unit: '°C',
      description: 'Arithmetic mean of the included temperature samples',
      provenanceIds: allSourceIds,
    },
    {
      id: 'samples-at-threshold',
      label: `Samples at or above ${vertical.thresholdC}°C`,
      value: aboveThreshold.length,
      unit: 'samples',
      description: `Discrete samples at or above the ${vertical.displayName} threshold`,
      provenanceIds: (aboveThreshold.length ? aboveThreshold : allReadings).map(
        (reading) => reading.provenance.id,
      ),
    },
  ];

  if (siteData.length > 1) {
    const siteAverages = siteData.map((site) => ({
      name: site.name,
      mean:
        site.readings.reduce((sum, reading) => sum + reading.temperatureC, 0) /
        site.readings.length,
      sourceIds: site.readings.map((reading) => reading.provenance.id),
    }));
    const warmestSite = siteAverages.reduce((a, b) =>
      b.mean > a.mean ? b : a,
    );
    const coolestSite = siteAverages.reduce((a, b) =>
      b.mean < a.mean ? b : a,
    );
    insights.push({
      id: 'site-mean-spread',
      label: 'Difference between site means',
      value: Number((warmestSite.mean - coolestSite.mean).toFixed(1)),
      unit: '°C',
      description: `${warmestSite.name} mean compared with ${coolestSite.name} mean`,
      provenanceIds: [...warmestSite.sourceIds, ...coolestSite.sourceIds],
    });
  }

  const sourceKinds = new Set(
    allReadings.map((reading) => reading.provenance.source),
  );
  const sourceNote = sourceKinds.has('mock')
    ? 'Mock fixture values are illustrative and are not real-world observations.'
    : 'These are observations for the selected sample times, not a forecast.';
  const draft = BriefSchema.parse({
    companyName: prospect.companyName,
    vertical: vertical.displayName,
    generatedAt: new Date().toISOString(),
    sites: siteData,
    insights,
    narrative: `${hottest.siteName} had the highest sampled temperature at ${hottest.temperatureC}°C. ${sourceNote}`,
    sources: allReadings.map((reading) => reading.provenance),
  });
  const grounded = await groundedNarrative(draft, new StubProvider());
  return BriefSchema.parse({ ...draft, narrative: grounded.text });
}
