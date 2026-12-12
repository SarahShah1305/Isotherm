import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Brief, Reading } from '../core/types.js';
import { loadVertical } from '../core/verticals.js';

const esc = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (character) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        character
      ] ?? character,
  );

function formatDate(value: string, withTime = true): string {
  const formatter = new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    ...(withTime ? { timeStyle: 'short' as const } : {}),
    timeZone: 'UTC',
  });
  return `${formatter.format(new Date(value))}${withTime ? ' UTC' : ''}`;
}

function durationLabel(readings: Reading[]): string {
  if (readings.length < 2) return 'one sample time';
  const times = readings
    .map((reading) => Date.parse(reading.timestamp))
    .sort((a, b) => a - b);
  const hours = (times[times.length - 1]! - times[0]!) / 3_600_000;
  if (hours < 1) return `${Math.round(hours * 60)} minutes`;
  const nearestHour = Math.round(hours);
  if (Math.abs(hours - nearestHour) < 0.05) {
    return `${nearestHour} ${nearestHour === 1 ? 'hour' : 'hours'}`;
  }
  return `${hours.toFixed(1)} hours`;
}

function citation(readings: Reading[]): string {
  const calls = [
    ...new Set(readings.map((reading) => reading.provenance.requestId)),
  ];
  return calls.map((id) => `<sup class="cite">[${esc(id)}]</sup>`).join(' ');
}

const seriesColors = ['#3b5bdb', '#2f5bff', '#7087de', '#8fa2f0', '#536dc8'];

function chart(sites: Brief['sites'], threshold: number): string {
  const series = sites
    .map((site, index) => ({
      site,
      index,
      readings: [...site.readings].sort(
        (a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp),
      ),
    }))
    .filter((item) => item.readings.length > 0);
  const ordered = series.flatMap((item) => item.readings);
  const values = ordered.map((reading) => reading.temperatureC);
  const observedMin = Math.min(...values);
  const observedMax = Math.max(...values);
  const padding = Math.max((observedMax - observedMin) * 0.2, 1);
  const min = Math.min(observedMin - padding, threshold - 0.5);
  const max = Math.max(observedMax + padding, threshold + 0.5);
  const minTime = Math.min(
    ...ordered.map((reading) => Date.parse(reading.timestamp)),
  );
  const maxTime = Math.max(
    ...ordered.map((reading) => Date.parse(reading.timestamp)),
  );
  const timeSpan = Math.max(maxTime - minTime, 1);
  const x = (reading: Reading) =>
    66 + ((Date.parse(reading.timestamp) - minTime) / timeSpan) * 620;
  const y = (value: number) => 24 + ((max - value) / (max - min)) * 168;
  const timeMarks = [minTime, minTime + timeSpan / 2, maxTime];
  const xLabels = timeMarks
    .map((timestampValue, index) => {
      const timestamp = new Date(timestampValue);
      const label = new Intl.DateTimeFormat('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        timeZone: 'UTC',
        timeZoneName: 'short',
      }).format(timestamp);
      return `<text class="axis" x="${66 + (index / 2) * 620}" y="225" text-anchor="${index === 0 ? 'start' : index === 2 ? 'end' : 'middle'}">${esc(label)}</text>`;
    })
    .join('');
  const thresholdVisible = threshold >= min && threshold <= max;
  const thresholdMark = thresholdVisible
    ? `<line x1="66" y1="${y(threshold)}" x2="686" y2="${y(threshold)}" class="threshold-line"/><text class="threshold-label" x="682" y="${y(threshold) - 5}" text-anchor="end">${threshold}°C threshold</text>`
    : '';
  const lines = series
    .map(({ readings, index }) => {
      const color = seriesColors[index % seriesColors.length]!;
      const points = readings
        .map(
          (reading) =>
            `${x(reading).toFixed(1)},${y(reading.temperatureC).toFixed(1)}`,
        )
        .join(' ');
      const dots = readings
        .map(
          (reading) =>
            `<circle cx="${x(reading)}" cy="${y(reading.temperatureC)}" r="2.2" class="sample-dot" style="stroke:${color}"><title>${esc(formatDate(reading.timestamp))} · ${reading.temperatureC}°C · ${esc(reading.provenance.id)}</title></circle>`,
        )
        .join('');
      return `<polyline points="${points}" class="temperature-line" style="stroke:${color}"/>${dots}`;
    })
    .join('');
  const low = observedMin.toFixed(1);
  const high = observedMax.toFixed(1);
  return `<svg viewBox="0 0 720 244" role="img" aria-label="Hourly temperature profile for ${esc(series.map((item) => item.site.name).join(', '))} in degrees Celsius from ${esc(formatDate(new Date(minTime).toISOString()))} to ${esc(formatDate(new Date(maxTime).toISOString()))}">
    <text class="axis" x="4" y="30">${high}°</text><text class="axis" x="4" y="192">${low}°</text>
    <line x1="66" y1="24" x2="66" y2="192" class="axis-line"/><line x1="66" y1="192" x2="686" y2="192" class="axis-line"/>
    ${thresholdMark}${lines}${xLabels}
    <text class="axis-title" x="375" y="242" text-anchor="middle">Sample time (UTC) · temperature (°C)</text>
  </svg>`;
}

function chartLegend(sites: Brief['sites']): string {
  return `<div class="chart-legend">${sites
    .filter((site) => site.readings.length > 0)
    .map((site) => {
      const index = sites.indexOf(site);
      return `<span><i style="background:${seriesColors[index % seriesColors.length]}"></i>${esc(site.name)} ${citation(site.readings)}</span>`;
    })
    .join('')}</div>`;
}

function rangeChart(low: Reading, mean: number, high: Reading): string {
  const span = Math.max(high.temperatureC - low.temperatureC, 1);
  const domainMin = low.temperatureC - span * 0.15;
  const domainMax = high.temperatureC + span * 0.15;
  const x = (temperature: number) =>
    54 + ((temperature - domainMin) / (domainMax - domainMin)) * 612;
  const lowX = x(low.temperatureC);
  const meanX = x(mean);
  const highX = x(high.temperatureC);
  return `<svg viewBox="0 0 720 118" role="img" aria-label="Temperature range from ${low.temperatureC.toFixed(1)} degrees Celsius minimum, through ${mean.toFixed(1)} degrees mean, to ${high.temperatureC.toFixed(1)} degrees maximum">
    <line x1="54" y1="91" x2="666" y2="91" class="range-track"/>
    <line x1="${lowX}" y1="91" x2="${highX}" y2="91" class="range-fill"/>
    <line x1="${lowX}" y1="32" x2="${lowX}" y2="91" class="range-stem"/><text class="range-label" x="${lowX}" y="23" text-anchor="middle">Low ${low.temperatureC.toFixed(1)}°C</text><circle cx="${lowX}" cy="91" r="5" class="range-dot"><title>Low ${low.temperatureC}°C · ${esc(low.provenance.id)}</title></circle>
    <line x1="${meanX}" y1="49" x2="${meanX}" y2="91" class="range-stem"/><text class="range-label" x="${meanX}" y="43" text-anchor="middle">Mean ${mean.toFixed(1)}°C</text><path d="M ${meanX} 84 l 7 7 -7 7 -7 -7 Z" class="range-mean"><title>Mean ${mean.toFixed(1)}°C · ${citation([low, high]).replace(/<[^>]+>/g, '')}</title></path>
    <line x1="${highX}" y1="70" x2="${highX}" y2="91" class="range-stem"/><text class="range-label" x="${highX}" y="66" text-anchor="middle">Peak ${high.temperatureC.toFixed(1)}°C</text><circle cx="${highX}" cy="91" r="5" class="range-dot"><title>Peak ${high.temperatureC}°C · ${esc(high.provenance.id)}</title></circle>
    <text class="range-axis" x="54" y="113">Lower</text><text class="range-axis" x="666" y="113" text-anchor="end">Higher</text>
  </svg>`;
}

function thresholdChart(
  thresholdCount: number,
  sampleCount: number,
  threshold: number,
  readings: Reading[],
): string {
  const belowCount = sampleCount - thresholdCount;
  const aboveWidth = sampleCount ? (thresholdCount / sampleCount) * 620 : 0;
  return `<div class="threshold-chart" role="img" aria-label="${thresholdCount} of ${sampleCount} samples at or above ${threshold} degrees Celsius; ${belowCount} below the threshold">
    <div class="threshold-bar"><span class="threshold-above" style="width:${(aboveWidth / 620) * 100}%"></span><span class="threshold-below" style="width:${100 - (aboveWidth / 620) * 100}%"></span></div>
    <div class="threshold-legend"><span><i class="legend-above"></i>At/above ${threshold}°C: ${thresholdCount} ${citation(thresholdCount ? readings.filter((reading) => reading.temperatureC >= threshold) : readings)}</span><span><i class="legend-below"></i>Below: ${belowCount} ${citation(readings.filter((reading) => reading.temperatureC < threshold))}</span></div>
  </div>`;
}

function siteMeanChart(
  sites: Array<{ name: string; mean: number; readings: Reading[] }>,
): string {
  const min = Math.min(...sites.map((site) => site.mean));
  const max = Math.max(...sites.map((site) => site.mean));
  const span = Math.max(max - min, 1);
  return `<div class="site-mean-chart" role="img" aria-label="Mean temperature comparison for the included sites">
    ${sites
      .map((site) => {
        const position = 8 + ((site.mean - min) / span) * 84;
        return `<div class="site-mean-row"><span class="site-mean-name">${esc(site.name)}</span><span class="site-mean-track"><i style="left:${position}%"></i></span><strong>${site.mean.toFixed(1)}°C ${citation(site.readings)}</strong></div>`;
      })
      .join('')}
  </div>`;
}

function siteSection(site: Brief['sites'][number], threshold: number): string {
  const readings = [...site.readings].sort(
    (a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp),
  );
  if (readings.length === 0) return '';
  const low = readings.reduce((a, b) =>
    a.temperatureC <= b.temperatureC ? a : b,
  );
  const high = readings.reduce((a, b) =>
    a.temperatureC >= b.temperatureC ? a : b,
  );
  const mean =
    readings.reduce((sum, reading) => sum + reading.temperatureC, 0) /
    readings.length;
  const thresholdCount = readings.filter(
    (reading) => reading.temperatureC >= threshold,
  ).length;
  const first = readings[0]!;
  const last = readings.at(-1)!;
  const mock = readings.some((reading) => reading.provenance.source === 'mock');
  return `<article class="site">
    <div class="site-heading"><div><p class="eyebrow">${site.inferred ? 'SAMPLE LOCATION' : 'SITE'}</p><h2>${esc(site.name)}</h2></div><span class="source-pill ${mock ? 'mock' : 'live'}">${mock ? 'Illustrative fixture' : 'FortyGuard API'}</span></div>
    ${site.inferred ? '<p class="note">Sample fixture location; not found by company search.</p>' : ''}
    <p class="period"><strong>Profile:</strong> ${readings.length} hourly samples across ${esc(durationLabel(readings))}. <span>${esc(formatDate(first.timestamp))} → ${esc(formatDate(last.timestamp))} · UTC</span></p>
    <div class="site-stats">
      <div><span>Low</span><strong>${low.temperatureC.toFixed(1)}°C ${citation([low])}</strong><small>${esc(formatDate(low.timestamp))}</small></div>
      <div><span>Mean</span><strong>${mean.toFixed(1)}°C ${citation(readings)}</strong><small>Across ${readings.length} samples</small></div>
      <div><span>Peak</span><strong>${high.temperatureC.toFixed(1)}°C ${citation([high])}</strong><small>${esc(formatDate(high.timestamp))}</small></div>
      <div><span>At/above ${threshold}°C</span><strong>${thresholdCount} / ${readings.length} ${citation(thresholdCount ? readings.filter((reading) => reading.temperatureC >= threshold) : readings)}</strong><small>Discrete samples, not continuous hours</small></div>
    </div>
    <details class="reading-details"><summary>Inspect readings and provenance</summary><div class="table-scroll"><table><thead><tr><th>Sample time (UTC)</th><th>Temperature</th><th>Provenance ID</th></tr></thead><tbody>${readings.map((reading) => `<tr><td>${esc(formatDate(reading.timestamp))}</td><td>${reading.temperatureC.toFixed(1)}°C</td><td><code>${esc(reading.provenance.id)}</code></td></tr>`).join('')}</tbody></table></div></details>
  </article>`;
}

export async function renderBrief(
  brief: Brief,
  outDir: string,
): Promise<{ htmlPath: string; emailPath: string }> {
  const vertical = await loadVertical(
    brief.vertical.toLowerCase().split(' ')[0] ?? 'logistics',
  ).catch(() => loadVertical('logistics'));
  await mkdir(outDir, { recursive: true });
  const allReadings = brief.sites.flatMap((site) => site.readings);
  const orderedReadings = [...allReadings].sort(
    (a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp),
  );
  const first = orderedReadings[0];
  const last = orderedReadings.at(-1);
  const fetchedAt = [
    ...new Set(brief.sources.map((source) => source.fetchedAt)),
  ].sort();
  const mean = allReadings.length
    ? allReadings.reduce((sum, reading) => sum + reading.temperatureC, 0) /
      allReadings.length
    : 0;
  const peakInsight = brief.insights.find(
    (insight) => insight.id === 'peak-temperature',
  );
  const meanInsight = brief.insights.find(
    (insight) => insight.id === 'mean-temperature',
  );
  const thresholdInsight = brief.insights.find(
    (insight) => insight.id === 'samples-at-threshold',
  );
  const threshold = Number(
    thresholdInsight?.label.match(/([\d.]+)°C/)?.[1] ?? 30,
  );
  const peak = allReadings.reduce<Reading | undefined>(
    (best, reading) =>
      !best || reading.temperatureC > best.temperatureC ? reading : best,
    undefined,
  );
  const requestGroups = new Map<string, Reading[]>();
  for (const reading of allReadings) {
    const group = requestGroups.get(reading.provenance.requestId) ?? [];
    group.push(reading);
    requestGroups.set(reading.provenance.requestId, group);
  }
  const isMock = allReadings.some(
    (reading) => reading.provenance.source === 'mock',
  );
  const sourceCaveat = isMock
    ? 'This brief uses synthetic fixture values for demonstration. Sample times are assigned for chart display; they are not dates when these temperatures were observed.'
    : 'This brief reports API observations for the selected samples. It is not a real-time weather forecast.';
  const metricCard = (label: string, value: string, detail: string) =>
    `<article class="metric"><span>${label}</span><strong>${value}</strong><small>${detail}</small></article>`;
  const rows = brief.sites.map((site) => siteSection(site, threshold)).join('');
  const hourlyPeakLabel = peak ? formatDate(peak.timestamp) : '—';
  const insightCards = [
    metricCard(
      'Overall mean',
      `${(meanInsight?.value ?? mean).toFixed(1)}°C ${citation(allReadings)}`,
      `${allReadings.length} temperature samples`,
    ),
    metricCard(
      'Highest sample',
      `${(peakInsight?.value ?? peak?.temperatureC ?? 0).toFixed(1)}°C ${peak ? citation([peak]) : ''}`,
      peak ? `${esc(peak.siteName)} · ${esc(hourlyPeakLabel)}` : 'No samples',
    ),
    metricCard(
      'Threshold samples',
      `${thresholdInsight?.value ?? 0} / ${allReadings.length} ${citation(allReadings)}`,
      `At or above ${threshold}°C · discrete sample count`,
    ),
    metricCard(
      'Data window',
      first && last ? esc(durationLabel(orderedReadings)) : '—',
      first && last
        ? `${esc(formatDate(first.timestamp))} → ${esc(formatDate(last.timestamp))} · UTC`
        : 'No timestamped samples',
    ),
  ].join('');
  const fetchedLabel = fetchedAt.length
    ? fetchedAt.map((date) => formatDate(date)).join(' · ')
    : 'Unavailable';
  const locationPrompt = peak
    ? `Ask whether operations at ${esc(peak.siteName)} change around the sampled peak time (${esc(hourlyPeakLabel)}).`
    : 'Confirm which operating hours matter most at each site.';
  const thresholdPrompt = `Discuss how the ${threshold}°C ${esc(brief.vertical)} screening threshold relates to the observed samples; the count is not a continuous exposure duration.`;
  const siteMeans = brief.sites
    .filter((site) => site.readings.length > 0)
    .map((site) => ({
      name: site.name,
      mean:
        site.readings.reduce((sum, reading) => sum + reading.temperatureC, 0) /
        site.readings.length,
      readings: site.readings,
    }))
    .sort((a, b) => a.mean - b.mean);
  const siteComparison =
    siteMeans.length > 1
      ? `<section class="comparison"><div class="aurora aurora-wave" aria-hidden="true"><span></span><span></span></div><div class="content"><p class="eyebrow">LOCATION COMPARISON</p><h2>How the included sites compare</h2>${siteMeanChart(siteMeans)}<p><strong>${esc(siteMeans.at(-1)!.name)}</strong> has the highest mean (${siteMeans.at(-1)!.mean.toFixed(1)}°C ${citation(siteMeans.at(-1)!.readings)}); <strong>${esc(siteMeans[0]!.name)}</strong> has the lowest (${siteMeans[0]!.mean.toFixed(1)}°C ${citation(siteMeans[0]!.readings)}). The mean gap is ${(siteMeans.at(-1)!.mean - siteMeans[0]!.mean).toFixed(1)}°C ${citation([...siteMeans[0]!.readings, ...siteMeans.at(-1)!.readings])}.</p><p class="provenance-intro">This compares only the sites and sample windows included in this brief; it does not rank all company locations.</p></div></section>`
      : '';
  const overallLow = allReadings.reduce((a, b) =>
    a.temperatureC <= b.temperatureC ? a : b,
  );
  const overallHigh = allReadings.reduce((a, b) =>
    a.temperatureC >= b.temperatureC ? a : b,
  );
  const reportCharts = `<section class="report-charts">
    <section class="chart-panel trend-panel"><h3>Hourly temperature profile</h3>${chart(brief.sites, threshold)}${chartLegend(brief.sites)}</section>
    <section class="chart-panel"><h3>Temperature range</h3>${rangeChart(overallLow, mean, overallHigh)}</section>
    <section class="chart-panel"><h3>Threshold samples</h3>${thresholdChart(thresholdInsight?.value ?? 0, allReadings.length, threshold, allReadings)}</section>
  </section>`;
  const requests = [...requestGroups.entries()]
    .map(([requestId, readings]) => {
      const sample = readings[0]!;
      return `<tr><td><code>${esc(requestId)}</code></td><td>${esc(sample.siteName)}</td><td>${esc(sample.provenance.source)}</td><td>${esc(sample.provenance.endpoint)}</td><td>${esc(formatDate(sample.provenance.fetchedAt))}</td><td>${readings.length}</td><td>${sample.provenance.cached ? 'Yes' : 'No'}</td></tr>`;
    })
    .join('');
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width">
  <meta name="color-scheme" content="light">
  <title>Isotherm | ${esc(brief.companyName)}</title>
  <style>
    :root{color-scheme:light;--page:#f4f6fa;--white:#fff;--ink:#14161f;--muted:#555b68;--blue:#3b5bdb;--blue-bright:#2f5bff;--line:#e3e6ee;--soft:#edf0f6}
    *{box-sizing:border-box}
    body{margin:0;background:var(--page);color:var(--ink);font:14px/1.6 Inter,ui-sans-serif,system-ui,-apple-system,sans-serif}
    .report{max-width:1180px;margin:0 auto;padding:36px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:64px;row-gap:30px;align-items:start}
    .panel{min-width:0;position:relative;background:transparent;border:0;border-radius:0;box-shadow:none;padding:0;overflow:visible}
    .hero{grid-column:1/-1;min-height:230px;padding:30px 34px;display:flex;flex-direction:column;justify-content:space-between;background:var(--white);border-radius:12px;overflow:hidden}
    .hero-copy,.generated,.content{position:relative;z-index:1}
    .aurora{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:0}
    .aurora span{position:absolute;display:block;border-radius:50%;filter:blur(42px);opacity:.5}
    .aurora-hero span:nth-child(1){width:210px;height:56px;right:-26px;top:12px;background:linear-gradient(90deg,#b9c3f5,#fff,#9ed8e8)}
    .aurora-hero span:nth-child(2){width:205px;height:62px;right:-22px;top:67px;background:linear-gradient(90deg,#8fa2f0,#2f5bff,#b9c3f5)}
    .aurora-hero span:nth-child(3){width:200px;height:58px;right:-28px;top:124px;background:linear-gradient(90deg,#b9c3f5,#8fa2f0,#9ed8e8)}
    .aurora-hero span:nth-child(4){width:175px;height:42px;right:-15px;top:174px;background:linear-gradient(90deg,#fff,#9ed8e8,#b9c3f5)}
    .aurora-wave span:first-child{width:270px;height:70px;right:-115px;top:-34px;background:linear-gradient(100deg,#b9c3f5,#8fa2f0,#fff)}
    .aurora-wave span:last-child{width:190px;height:90px;right:-116px;top:4px;background:linear-gradient(110deg,#9ed8e8,#b9c3f5,#fff)}
    .aurora-note span:first-child{width:250px;height:58px;right:-110px;top:-27px;background:linear-gradient(95deg,#8fa2f0,#b9c3f5,#fff)}
    .aurora-note span:last-child{width:160px;height:80px;right:-100px;top:8px;background:linear-gradient(90deg,#b9c3f5,#9ed8e8,#fff)}
    .brand{font-size:10px;letter-spacing:.12em;font-weight:650;color:#4b5568}
    h1{max-width:650px;margin:17px 0 0;font-size:clamp(30px,4vw,44px);font-weight:650;line-height:1.08;letter-spacing:-.04em}
    h1:after{content:"";display:block;width:32px;height:2px;margin-top:14px;background:var(--blue)}
    h2{margin:0 0 13px;font-size:21px;font-weight:600;line-height:1.25;letter-spacing:-.02em}
    h2:after{content:"";display:block;width:30px;height:2px;margin-top:8px;background:var(--blue)}
    p{margin:.45rem 0}.subtitle{color:var(--muted);font-size:14px}.generated{color:#6c7280;font-size:10px;margin-top:22px}
    .section-title{grid-column:1/-1;margin:0 0 -15px;font-size:22px}
    .eyebrow{margin:0 0 6px;color:#687083;font-size:9px;font-weight:550;letter-spacing:.025em}
    .summary{grid-column:1/-1;display:flex;align-items:flex-end;justify-content:space-between;gap:28px;padding:8px 2px 22px;border-bottom:1px solid var(--line)}
    .summary-copy{max-width:65ch}.summary-date{flex:none;text-align:right;color:var(--muted);font-size:10px;line-height:1.8}.summary-date strong{color:#343947;font-weight:600}
    .metrics-panel{grid-column:1/-1}.metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:20px}
    .metric{min-width:0;padding:8px 2px;background:transparent;border:0;border-radius:0;box-shadow:none}
    .metric span,.site-stats span{display:block;color:var(--muted);font-size:10px}
    .metric strong{display:block;margin:3px 0;font-size:27px;font-weight:650;line-height:1.16;letter-spacing:-.035em;overflow-wrap:anywhere}
    .metric small,.site-stats small{display:block;color:var(--muted);font-size:9px;line-height:1.5}
    .cite{color:#7a8294;font-size:7px;font-weight:400;overflow-wrap:anywhere;vertical-align:super}
    .comparison{grid-column:1/-1;position:relative;overflow:hidden;padding:24px 26px;background:var(--soft);border-radius:12px}.comparison .content{max-width:74ch}.site-mean-chart{display:grid;gap:10px;margin:14px 0 18px}.site-mean-row{display:grid;grid-template-columns:minmax(100px,180px) minmax(100px,1fr) auto;align-items:center;gap:12px;font-size:10px}.site-mean-name{overflow-wrap:anywhere}.site-mean-track{position:relative;height:2px;background:#d2d9e9}.site-mean-track i{position:absolute;top:50%;width:10px;height:10px;border:2px solid #fff;border-radius:50%;background:var(--blue);transform:translate(-50%,-50%)}.site-mean-row strong{font-size:10px;font-weight:550;white-space:nowrap}
    .report-charts{grid-column:1/-1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.site{grid-column:auto;min-width:0;padding:0 0 23px;border-bottom:1px solid var(--line)}.site-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.site-heading h2{overflow-wrap:anywhere}
    .source-pill{flex:none;border-radius:99px;padding:3px 8px;font-size:9px;font-weight:600}.source-pill.mock{background:#edf0f6;color:#515b72}.source-pill.live{background:#e8eefb;color:#354e9d}
    .note{color:#626a79;font-size:10px}.period{margin:10px 0 4px;font-size:11px}.period span{display:block;color:var(--muted);font-size:9px}
    .chart-panel{min-width:0;margin:0;padding:12px 14px 6px;background:#edf0f6;border-radius:12px}.trend-panel{grid-column:1/-1}.chart-panel h3{margin:0 0 5px;color:#555b68;font-size:11px;font-weight:550}.chart-legend{display:flex;flex-wrap:wrap;gap:5px 16px;margin:5px 8px 2px;color:#555b68;font-size:9px}.chart-legend span{display:flex;align-items:center;gap:5px}.chart-legend i{display:inline-block;width:12px;height:2px;border-radius:2px}.site svg,.report-charts svg{display:block;width:100%;height:auto;margin:0;overflow:visible}.axis{fill:#737989;font:10px system-ui,sans-serif}.axis-title{fill:#737989;font:10px system-ui,sans-serif}.axis-line{stroke:#d7dce7;stroke-width:.7}.temperature-line{fill:none;stroke:var(--blue);stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.sample-dot{fill:#fff;stroke:var(--blue);stroke-width:1.4}.threshold-line{stroke:#8795c7;stroke-width:1;stroke-dasharray:4 5}.threshold-label{fill:#596ba8;font:9px system-ui,sans-serif}.range-track{stroke:#d2d8e5;stroke-width:4;stroke-linecap:round}.range-fill{stroke:var(--blue);stroke-width:3;stroke-linecap:round}.range-stem{stroke:#8995ba;stroke-width:1;stroke-dasharray:2 3}.range-dot{fill:#fff;stroke:var(--blue);stroke-width:2}.range-mean{fill:var(--blue)}.range-label{fill:#404858;font:11px system-ui,sans-serif}.range-axis{fill:#737989;font:9px system-ui,sans-serif}.threshold-chart{padding:8px 2px 2px}.threshold-bar{display:flex;width:100%;height:22px;overflow:hidden;border-radius:99px;background:#dce2f2}.threshold-above{height:100%;background:var(--blue)}.threshold-below{height:100%;background:#dce2f2}.threshold-legend{display:flex;justify-content:space-between;gap:10px;margin-top:12px;color:#555b68;font-size:9px}.threshold-legend span{min-width:0}.legend-above,.legend-below{display:inline-block;width:7px;height:7px;margin-right:5px;border-radius:50%;background:var(--blue)}.legend-below{background:#9ba9d5}
    .site-stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;padding-top:8px}.site-stats>div{min-width:0;padding:3px 2px}.site-stats strong{display:block;margin:3px 0;font-size:13px;font-weight:580;overflow-wrap:anywhere}
    .reading-details{margin-top:10px;font-size:10px;color:var(--muted)}summary{cursor:pointer}.table-scroll{overflow-x:auto}table{width:100%;border-collapse:collapse;font-size:9px;margin-top:8px}td,th{text-align:left;vertical-align:top;border:0;padding:9px 8px}tbody tr:not(:last-child){border-bottom:1px solid var(--line)}th{color:var(--muted);font-weight:550}code{font-size:8px;overflow-wrap:anywhere}
    .talking-points,.recommendations{min-width:0;position:relative;overflow:hidden;padding:12px 4px}.talking-points .content{position:relative;z-index:1}.talking-points li,.recommendations li{margin:.38rem 0}.talking-points ul,.recommendations ul{padding-left:17px}.talking-points li::marker,.recommendations li::marker{content:"+  ";color:var(--blue);font-weight:700}
    .sources{grid-column:1/-1;padding-top:6px}.provenance-intro,.disclaimer{font-size:10px;color:var(--muted)}.disclaimer,footer{grid-column:1/-1;padding:4px 2px;color:var(--muted);font-size:9px}footer{border-top:1px solid var(--line);padding-top:10px}
    @media(max-width:760px){.report{grid-template-columns:1fr;padding:20px;row-gap:25px}.hero,.summary,.metrics-panel,.report-charts,.comparison,.sources,.section-title,.disclaimer,footer{grid-column:1}.hero{min-height:190px;padding:25px 22px}.aurora-hero span{right:-100px}.summary{display:block}.summary-date{text-align:left;margin-top:14px}.metrics{grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.site{padding-bottom:17px}.report-charts{grid-template-columns:1fr}.trend-panel{grid-column:1}.site-mean-row{grid-template-columns:minmax(80px,130px) minmax(70px,1fr) auto;gap:8px}.threshold-legend{flex-direction:column}}
    @media print{body{background:#fff;color:#14161f;font-size:9pt;print-color-adjust:exact;-webkit-print-color-adjust:exact}.report{max-width:none;padding:0 8mm;gap:16px 24px;grid-template-columns:repeat(2,minmax(0,1fr))}.hero{min-height:145px;padding:20px 24px}.aurora span{filter:blur(35px);opacity:.42}.summary{padding:4px 0 12px}.metrics{gap:8px}.metric strong{font-size:20px}.report-charts{gap:7px}.chart-panel{padding:6px 8px;break-inside:avoid}.trend-panel{grid-column:1/-1}.site svg,.report-charts svg{max-height:170px}.section-title{margin-bottom:-10px}.comparison{padding:15px 18px}details:not([open])>*:not(summary){display:none}.disclaimer,footer{font-size:8pt}}
  </style>
</head>
<body><main class="report">
  <header class="panel hero"><div class="aurora aurora-hero" aria-hidden="true"><span></span><span></span><span></span><span></span></div><div class="hero-copy"><div class="brand">ISOTHERM · LOCAL TEMPERATURE INTELLIGENCE</div><h1>${esc(brief.companyName)}<br>Heat brief</h1><p class="subtitle">${esc(brief.vertical)} · ${brief.sites.length} site${brief.sites.length === 1 ? '' : 's'}</p></div><p class="generated">Report generated ${esc(formatDate(brief.generatedAt))}</p></header>
  <section class="panel summary"><div class="summary-copy"><p class="eyebrow">THE DATA AT A GLANCE</p><h2>${allReadings.length} hourly samples across ${first && last ? esc(durationLabel(orderedReadings)) : 'an unavailable window'}</h2><p class="provenance-intro">${esc(sourceCaveat)}</p></div><div class="summary-date"><strong>Retrieved</strong><br>${esc(fetchedLabel)}<br><strong>Sample window (UTC)</strong><br>${first && last ? `${esc(formatDate(first.timestamp))} → ${esc(formatDate(last.timestamp))}` : 'Unavailable'}</div></section>
  <section class="panel metrics-panel"><p class="eyebrow">SCREENING SUMMARY</p><h2>What stands out</h2><div class="metrics">${insightCards}</div></section>
  ${reportCharts}
  ${siteComparison}
  <h2 class="section-title">Site profiles</h2>${rows}
  <section class="panel talking-points"><div class="aurora aurora-note" aria-hidden="true"><span></span><span></span></div><div class="content"><p class="eyebrow">FOR THE SALES CONVERSATION</p><h2>Questions grounded in this sample</h2><ul><li>${locationPrompt}</li><li>${thresholdPrompt}</li><li>Ask whether the selected site list covers the facilities relevant to this discussion; this report does not discover offices from a company name.</li></ul></div></section>
  <section class="panel recommendations"><p class="eyebrow">VERTICAL GUIDANCE</p><h2>Practical follow-up</h2><ul>${vertical.recommendations.map((item) => `<li>${esc(item)}</li>`).join('')}</ul></section>
  <section class="panel sources"><p class="eyebrow">AUDIT TRAIL</p><h2>Data sources</h2><p class="provenance-intro">Each chart point includes its provenance ID on hover. Expand a site's reading list to inspect exact sample timestamps and IDs. Request IDs below tie each site's readings to the provider call.</p><div class="table-scroll"><table><thead><tr><th>Request ID</th><th>Site</th><th>Source</th><th>Endpoint</th><th>Retrieved at (UTC)</th><th>Samples</th><th>Cached</th></tr></thead><tbody>${requests}</tbody></table></div><p class="provenance-intro"><strong>Fetched:</strong> ${esc(fetchedLabel)} · <strong>Sample window:</strong> ${first && last ? `${esc(formatDate(first.timestamp))} to ${esc(formatDate(last.timestamp))}` : 'Unavailable'}</p></section>
  <p class="disclaimer">Demo generated from public information; not an official FortyGuard document. All times are shown in UTC.</p>
  <footer>ISOTHERM · Prepared for human review · Outreach is a draft and is never sent automatically.</footer>
</main></body></html>`;
  const subject = vertical.emailSubject.replace(
    '{{company}}',
    brief.companyName,
  );
  const email = `# ${subject}\n\nHi there,\n\nI put together a short temperature brief for ${brief.companyName}. ${brief.narrative}${peakInsight?.provenanceIds[0] ? ` [${peakInsight.provenanceIds[0]}]` : ''}\n\nWould a quick walkthrough of the site-level temperature profile and its use for ${brief.vertical.toLowerCase()} operations be useful?\n\nBest,\nSyeda Sara Shah\n\n_Draft only. Review before sending._\n`;
  const htmlPath = join(outDir, 'heat-brief.html');
  const emailPath = join(outDir, 'outreach-email.md');
  await Promise.all([writeFile(htmlPath, html), writeFile(emailPath, email)]);
  return { htmlPath, emailPath };
}
