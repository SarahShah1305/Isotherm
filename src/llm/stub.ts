import type { Brief } from '../core/types.js';
import type { NarrativeProvider } from './provider.js';

export class StubProvider implements NarrativeProvider {
  async writeNarrative(brief: Brief): Promise<string> {
    const peak = brief.insights.find(
      (insight) => insight.id === 'peak-temperature',
    );
    const isMock = brief.sources.some((source) => source.source === 'mock');
    const context = isMock
      ? 'These mock fixture values are illustrative and are not real-world observations.'
      : 'This is an observation for the selected sample time, not a forecast.';
    return peak
      ? `${peak.description}: ${peak.value}°C. ${context}`
      : 'Review local conditions using the cited readings.';
  }
}
