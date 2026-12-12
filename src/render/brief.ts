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

function chart(readings: Reading[], threshold: number): string {
  const ordered = [...readings].sort(
    (a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp),
  );
  const values = ordered.map((reading) => reading.temperatureC);
  const observedMin = Math.min(...values);
  const observedMax = Math.max(...values);
  const padding = Math.max((observedMax - observedMin) * 0.2, 1);
  const min = Math.min(observedMin - padding, threshold - 0.5);
  const max = Math.max(observedMax + padding, threshold + 0.5);
  const x = (index: number) =>
    66 + (index / Math.max(ordered.length - 1, 1)) * 620;
  const y = (value: number) => 24 + ((max - value) / (max - min)) * 168;
  const points = ordered
    .map(
      (reading, index) =>
        `${x(index).toFixed(1)},${y(reading.temperatureC).toFixed(1)}`,
    )
    .join(' ');
  const middleIndex = Math.floor((ordered.length - 1) / 2);
  const xLabels = [...new Set([0, middleIndex, ordered.length - 1])]
    .map((index) => {
      const timestamp = new Date(ordered[index]!.timestamp);
      const label = new Intl.DateTimeFormat('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        timeZone: 'UTC',
        timeZoneName: 'short',
      }).format(timestamp);
      return `<text class="axis" x="${x(index)}" y="225" text-anchor="${index === 0 ? 'start' : index === ordered.length - 1 ? 'end' : 'middle'}">${esc(label)}</text>`;
    })
    .join('');
  const thresholdVisible = threshold >= min && threshold <= max;
  const thresholdMark = thresholdVisible
    ? `<line x1="66" y1="${y(threshold)}" x2="686" y2="${y(threshold)}" class="threshold-line"/><text class="threshold-label" x="682" y="${y(threshold) - 5}" text-anchor="end">${threshold}°C threshold</text>`
    : '';
  const dots = ordered
    .map(
      (reading, index) =>
        `<circle cx="${x(index)}" cy="${y(reading.temperatureC)}" r="4.5" class="sample-dot"><title>${esc(formatDate(reading.timestamp))} · ${reading.temperatureC}°C · ${esc(reading.provenance.id)}</title></circle>`,
    )
    .join('');
  const low = observedMin.toFixed(1);
  const high = observedMax.toFixed(1);
  return `<svg viewBox="0 0 720 244" role="img" aria-label="Hourly sample profile in degrees Celsius from ${esc(formatDate(ordered[0]!.timestamp))} to ${esc(formatDate(ordered.at(-1)!.timestamp))}">
    <text class="axis" x="4" y="30">${high}°</text><text class="axis" x="4" y="192">${low}°</text>
    <line x1="66" y1="24" x2="66" y2="192" class="axis-line"/><line x1="66" y1="192" x2="686" y2="192" class="axis-line"/>
    ${thresholdMark}<polyline points="${points}" class="temperature-line"/>${dots}${xLabels}
    <text class="axis-title" x="375" y="242" text-anchor="middle">Sample time (UTC) · temperature (°C)</text>
  </svg>`;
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
  return `<article class="site card">
    <div class="site-heading"><div><p class="eyebrow">${site.inferred ? 'SAMPLE LOCATION' : 'SITE'}</p><h2>${esc(site.name)}</h2></div><span class="source-pill ${mock ? 'mock' : 'live'}">${mock ? 'Illustrative fixture' : 'FortyGuard API'}</span></div>
    ${site.inferred ? '<p class="note">Sample fixture location; not found by company search.</p>' : ''}
    <p class="period"><strong>Profile:</strong> ${readings.length} hourly samples across ${esc(durationLabel(readings))}. <span>${esc(formatDate(first.timestamp))} → ${esc(formatDate(last.timestamp))} · UTC</span></p>
    ${chart(readings, threshold)}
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
      ? `<section class="card comparison"><p class="eyebrow">LOCATION COMPARISON</p><h2>How the included sites compare</h2><p><strong>${esc(siteMeans.at(-1)!.name)}</strong> has the highest mean (${siteMeans.at(-1)!.mean.toFixed(1)}°C ${citation(siteMeans.at(-1)!.readings)}); <strong>${esc(siteMeans[0]!.name)}</strong> has the lowest (${siteMeans[0]!.mean.toFixed(1)}°C ${citation(siteMeans[0]!.readings)}). The mean gap is ${(siteMeans.at(-1)!.mean - siteMeans[0]!.mean).toFixed(1)}°C ${citation([...siteMeans[0]!.readings, ...siteMeans.at(-1)!.readings])}.</p><p class="provenance-intro">This compares only the sites and sample windows included in this brief; it does not rank all company locations.</p></section>`
      : '';
  const requests = [...requestGroups.entries()]
    .map(([requestId, readings]) => {
      const sample = readings[0]!;
      return `<tr><td><code>${esc(requestId)}</code></td><td>${esc(sample.siteName)}</td><td>${esc(sample.provenance.source)}</td><td>${esc(sample.provenance.endpoint)}</td><td>${esc(formatDate(sample.provenance.fetchedAt))}</td><td>${readings.length}</td><td>${sample.provenance.cached ? 'Yes' : 'No'}</td></tr>`;
    })
    .join('');
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light dark"><title>Isotherm | ${esc(brief.companyName)}</title>
<style>
:root{color-scheme:light dark;--bg:#f4f6f8;--fg:#172733;--muted:#60717d;--card:#fff;--line:#dbe3e7;--accent:#dd633f;--teal:#167f78;--soft:#eaf3f2}*{box-sizing:border-box}body{font:15px/1.5 Inter,ui-sans-serif,system-ui,-apple-system,sans-serif;background:var(--bg);color:var(--fg);max-width:1020px;margin:0 auto;padding:30px 24px 40px}header,.card,.metric{background:var(--card);border:1px solid var(--line);border-radius:16px}header{padding:30px 34px;background:linear-gradient(125deg,#102c3a,#1d5960);color:white;border:0}.brand{font-size:12px;letter-spacing:.16em;font-weight:700;color:#a9dad1}.brand-name{font-size:12px;letter-spacing:.16em;font-weight:750;color:#a9dad1}h1{font-size:clamp(30px,5vw,48px);line-height:1.1;letter-spacing:-.035em;margin:10px 0}h2{letter-spacing:-.02em;margin:.1rem 0 .5rem}.subtitle{color:#d6e5e8;margin:0}.generated{font-size:12px;color:#c0d3d5;margin-top:18px}.section-title{margin:28px 2px 12px;font-size:20px}.metrics{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}.metric{padding:17px}.metric span,.site-stats span{display:block;color:var(--muted);font-size:12px}.metric strong{display:block;font-size:24px;line-height:1.2;margin:8px 0;letter-spacing:-.03em}.metric small,.site-stats small{display:block;color:var(--muted);font-size:11px;line-height:1.4}.cite{font-size:9px;color:var(--teal);font-weight:650;overflow-wrap:anywhere}.site{padding:22px;margin:12px 0}.site-heading{display:flex;align-items:center;justify-content:space-between;gap:16px}.eyebrow{font-size:10px;letter-spacing:.14em;color:var(--teal);font-weight:750;margin:0 0 4px}.source-pill{border-radius:999px;padding:5px 10px;font-size:11px;font-weight:700;white-space:nowrap}.source-pill.mock{background:#fff1de;color:#8c4b10}.source-pill.live{background:#dcf2e9;color:#176148}.note{color:#9a5b20;font-size:12px}.period{font-size:13px;color:var(--muted);margin:.6rem 0 0}.period span{display:block;font-size:11px}.site svg{display:block;width:100%;height:auto;margin:5px 0 8px;overflow:visible}.axis{fill:var(--muted);font:11px system-ui,sans-serif}.axis-title{fill:var(--muted);font:11px system-ui,sans-serif}.axis-line{stroke:var(--line);stroke-width:1}.temperature-line{fill:none;stroke:var(--accent);stroke-width:3;stroke-linecap:round;stroke-linejoin:round}.sample-dot{fill:var(--card);stroke:var(--accent);stroke-width:3}.threshold-line{stroke:var(--teal);stroke-width:1.5;stroke-dasharray:6 5}.threshold-label{fill:var(--teal);font:10px system-ui,sans-serif}.site-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;border-top:1px solid var(--line);padding-top:14px}.site-stats>div{padding:4px 8px}.site-stats strong{display:block;margin:5px 0;font-size:16px}.reading-details{margin-top:14px;font-size:12px;color:var(--muted)}summary{cursor:pointer}.table-scroll{overflow-x:auto}table{width:100%;border-collapse:collapse;font-size:11px;margin-top:10px}td,th{text-align:left;vertical-align:top;border-bottom:1px solid var(--line);padding:8px}th{color:var(--muted)}code{font-size:10px;overflow-wrap:anywhere}.talking-points,.recommendations,.sources,.comparison{padding:22px;margin:12px 0}.talking-points{background:var(--soft)}.talking-points li,.recommendations li{margin:.45rem 0}.provenance-intro,.disclaimer{font-size:12px;color:var(--muted)}footer{padding:18px 4px;color:var(--muted);font-size:11px}@media(prefers-color-scheme:dark){:root{--bg:#111b22;--fg:#e9f0f2;--muted:#a7b5bc;--card:#1a2932;--line:#344650;--soft:#203b3b}.source-pill.mock{background:#4b3825;color:#ffce91}.source-pill.live{background:#1e453a;color:#9ce1be}.note{color:#ffc780}}@media(max-width:720px){body{padding:16px 12px}.metrics{grid-template-columns:repeat(2,1fr)}.site-stats{grid-template-columns:repeat(2,1fr)}header{padding:24px}.site{padding:16px}}@media print{body{max-width:none;background:white;color:#172733;margin:0;padding:0 8mm;font-size:10pt;print-color-adjust:exact;-webkit-print-color-adjust:exact}header{border-radius:0;margin:0 -8mm;padding:12mm 8mm}.card,.metric{box-shadow:none;break-inside:avoid}.section-title{margin-top:16px}.site{padding:14px;margin:8px 0}.metrics{gap:7px}.metric{padding:10px}.metric strong{font-size:18px}.site svg{max-height:185px}.talking-points,.recommendations,.sources,.comparison{padding:12px}details:not([open])>*:not(summary){display:none}a{color:inherit;text-decoration:none}footer{padding:8px 0}}
</style></head><body>
<header><div class="brand-name">ISOTHERM · LOCAL TEMPERATURE INTELLIGENCE</div><h1>${esc(brief.companyName)}<br>Heat brief</h1><p class="subtitle">${esc(brief.vertical)} · ${brief.sites.length} site${brief.sites.length === 1 ? '' : 's'}</p><p class="generated">Report generated ${esc(formatDate(brief.generatedAt))}</p></header>
<main><h2 class="section-title">At a glance</h2><section class="metrics">${insightCards}</section>
${siteComparison}
<h2 class="section-title">Site profiles</h2>${rows}
<section class="card talking-points"><p class="eyebrow">FOR THE SALES CONVERSATION</p><h2>Questions grounded in this sample</h2><ul><li>${locationPrompt}</li><li>${thresholdPrompt}</li><li>Ask whether the selected site list covers the facilities relevant to this discussion; this report does not discover offices from a company name.</li></ul></section>
<section class="card recommendations"><p class="eyebrow">VERTICAL GUIDANCE</p><h2>Practical follow-up</h2><ul>${vertical.recommendations.map((item) => `<li>${esc(item)}</li>`).join('')}</ul></section>
<section class="card sources"><p class="eyebrow">AUDIT TRAIL</p><h2>Data sources</h2><p class="provenance-intro">Each chart point includes its provenance ID on hover. Expand a site's reading list to inspect exact sample timestamps and IDs. Request IDs below tie each site's readings to the provider call.</p><div class="table-scroll"><table><thead><tr><th>Request ID</th><th>Site</th><th>Source</th><th>Endpoint</th><th>Retrieved at (UTC)</th><th>Samples</th><th>Cached</th></tr></thead><tbody>${requests}</tbody></table></div><p class="provenance-intro"><strong>Fetched:</strong> ${esc(fetchedLabel)} · <strong>Sample window:</strong> ${first && last ? `${esc(formatDate(first.timestamp))} to ${esc(formatDate(last.timestamp))}` : 'Unavailable'}</p></section>
<p class="disclaimer">${esc(sourceCaveat)} Demo generated from public information; not an official FortyGuard document. Sample timestamps are shown in UTC.</p></main><footer>ISOTHERM · Prepared for human review · Outreach is a draft and is never sent automatically.</footer></body></html>`;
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
