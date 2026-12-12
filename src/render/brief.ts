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
  return `<article class="site panel">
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
      ? `<section class="panel comparison"><p class="eyebrow">LOCATION COMPARISON</p><h2>How the included sites compare</h2><p><strong>${esc(siteMeans.at(-1)!.name)}</strong> has the highest mean (${siteMeans.at(-1)!.mean.toFixed(1)}°C ${citation(siteMeans.at(-1)!.readings)}); <strong>${esc(siteMeans[0]!.name)}</strong> has the lowest (${siteMeans[0]!.mean.toFixed(1)}°C ${citation(siteMeans[0]!.readings)}). The mean gap is ${(siteMeans.at(-1)!.mean - siteMeans[0]!.mean).toFixed(1)}°C ${citation([...siteMeans[0]!.readings, ...siteMeans.at(-1)!.readings])}.</p><p class="provenance-intro">This compares only the sites and sample windows included in this brief; it does not rank all company locations.</p></section>`
      : '';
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
  <meta name="color-scheme" content="light dark">
  <title>Isotherm | ${esc(brief.companyName)}</title>
  <style>
    :root{color-scheme:light dark;--page:#b9c8ef;--ink:#17212a;--muted:#64717c;--panel:#eef0f2;--line:#fff;--blue:#3158b7;--blue-soft:#e2e9fb;--teal:#167c86;--warm:#c77739;--shadow:0 12px 30px #455b8b12}
    *{box-sizing:border-box}
    body{margin:0;background:var(--page);color:var(--ink);font:14px/1.55 Inter,ui-sans-serif,system-ui,-apple-system,sans-serif}
    .report{max-width:1120px;margin:0 auto;padding:30px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px;align-items:stretch}
    .panel,.metric{position:relative;isolation:isolate;overflow:hidden;background:var(--panel);border:1px solid #ffffffb8;border-radius:18px;box-shadow:var(--shadow)}
    .panel{padding:24px}
    .hero{grid-column:1/-1;min-height:208px;padding:34px;display:flex;flex-direction:column;justify-content:space-between}
    .hero:after,.glow:after{content:"";position:absolute;z-index:0;pointer-events:none;filter:blur(18px);opacity:.68}
    .hero>div,.hero>p,.comparison>*,.talking-points>*{position:relative;z-index:1}
    .hero:after{right:-2%;top:-15%;width:42%;height:135%;background:radial-gradient(ellipse at 68% 18%,#fff 0 9%,transparent 28%),radial-gradient(ellipse at 64% 48%,#778dea 0 14%,transparent 38%),radial-gradient(ellipse at 80% 82%,#39c9cf 0 8%,transparent 30%)}
    .brand{font-size:11px;letter-spacing:.17em;font-weight:760;color:var(--blue)}
    h1{max-width:650px;margin:16px 0 6px;font-size:clamp(32px,5vw,52px);line-height:1.06;letter-spacing:-.045em}
    h2{margin:0 0 10px;font-size:19px;line-height:1.25;letter-spacing:-.025em}
    p{margin:.45rem 0}.subtitle{color:var(--muted);font-size:15px}.generated{color:var(--muted);font-size:11px;margin-top:20px}
    .section-title{grid-column:1/-1;margin:10px 2px -8px;font-size:20px}
    .eyebrow{margin:0 0 7px;color:var(--blue);font-size:10px;font-weight:760;letter-spacing:.15em}
    .summary{grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;gap:24px}
    .summary-copy{max-width:65ch}.summary-date{flex:none;text-align:right;color:var(--muted);font-size:11px}
    .metrics-panel{grid-column:1/-1}.metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
    .metric{padding:15px 16px;border-color:#fff;background:#f8f9fae8;box-shadow:none}
    .metric span,.site-stats span{display:block;color:var(--muted);font-size:11px}
    .metric strong{display:block;margin:7px 0;font-size:23px;line-height:1.18;letter-spacing:-.035em;overflow-wrap:anywhere}
    .metric small,.site-stats small{display:block;color:var(--muted);font-size:10px;line-height:1.45}
    .cite{color:var(--blue);font-size:9px;font-weight:650;overflow-wrap:anywhere}
    .comparison{grid-column:1/-1}.comparison:after{right:-5%;top:-40%;width:40%;height:180%;background:radial-gradient(ellipse at 70% 42%,#8297ef 0 14%,transparent 44%),radial-gradient(ellipse at 65% 82%,#51cbcf 0 8%,transparent 34%)}
    .site{padding:20px;min-width:0}.site-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.site-heading h2{overflow-wrap:anywhere}
    .source-pill{flex:none;border-radius:99px;padding:4px 9px;font-size:10px;font-weight:720}.source-pill.mock{background:#fae9d7;color:#8c4c19}.source-pill.live{background:#dcefe7;color:#176148}
    .note{color:#8c4c19;font-size:11px}.period{margin:12px 0 4px;font-size:12px}.period span{display:block;color:var(--muted);font-size:10px}
    .site svg{display:block;width:100%;height:auto;margin:8px 0;overflow:visible}.axis{fill:var(--muted);font:11px system-ui,sans-serif}.axis-title{fill:var(--muted);font:11px system-ui,sans-serif}.axis-line{stroke:#aab4c0;stroke-width:1}.temperature-line{fill:none;stroke:var(--blue);stroke-width:3;stroke-linecap:round;stroke-linejoin:round}.sample-dot{fill:var(--panel);stroke:var(--blue);stroke-width:2.5}.threshold-line{stroke:var(--teal);stroke-width:1.5;stroke-dasharray:6 5}.threshold-label{fill:var(--teal);font:10px system-ui,sans-serif}
    .site-stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;border-top:1px solid #d4dbe1;padding-top:12px}.site-stats>div{min-width:0;padding:4px 5px}.site-stats strong{display:block;margin:4px 0;font-size:14px;overflow-wrap:anywhere}
    .reading-details{margin-top:12px;font-size:11px;color:var(--muted)}summary{cursor:pointer}.table-scroll{overflow-x:auto}table{width:100%;border-collapse:collapse;font-size:10px;margin-top:8px}td,th{text-align:left;vertical-align:top;border-bottom:1px solid #d9dfe4;padding:7px}th{color:var(--muted)}code{font-size:9px;overflow-wrap:anywhere}
    .talking-points,.recommendations{min-width:0}.talking-points{background:#e6ebf8}.talking-points:after{right:-15%;top:-40%;width:58%;height:150%;background:radial-gradient(ellipse at 70% 45%,#90a3ef 0 15%,transparent 43%),radial-gradient(ellipse at 84% 75%,#45c7d0 0 9%,transparent 32%)}
    .talking-points li,.recommendations li{margin:.5rem 0}.provenance-intro,.disclaimer{font-size:11px;color:var(--muted)}.sources{grid-column:1/-1}.disclaimer,footer{grid-column:1/-1;padding:4px 3px;color:var(--muted);font-size:10px}footer{border-top:1px solid #ffffffa8;padding-top:12px}
    @media(prefers-color-scheme:dark){:root{--page:#202b43;--ink:#e9edf5;--muted:#b4bfce;--panel:#303a4d;--line:#ffffff35;--blue:#a9bcff;--blue-soft:#384866;--teal:#69d3d0;--warm:#ffc27e;--shadow:0 12px 30px #10172730}.panel,.metric{border-color:#ffffff20}.metric{background:#3a4558}.source-pill.mock{background:#574430;color:#ffce91}.source-pill.live{background:#254a40;color:#a3e5c5}.note{color:#ffd093}.talking-points{background:#39465d}.site-stats{border-color:#586477}td,th{border-color:#586477}.axis-line{stroke:#68778f}.sample-dot{fill:var(--panel)}}
    @media(max-width:760px){.report{grid-template-columns:1fr;padding:14px;gap:12px}.hero,.summary,.metrics-panel,.comparison,.sources,.section-title,.disclaimer,footer{grid-column:1}.hero{min-height:185px;padding:24px}.hero:after{width:54%;opacity:.48}.panel{padding:18px}.summary{display:block}.summary-date{text-align:left;margin-top:12px}.metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.site{padding:17px}}
    @media print{body{background:#fff;color:#17212a;font-size:9pt;print-color-adjust:exact;-webkit-print-color-adjust:exact}.report{max-width:none;padding:0;gap:9px;grid-template-columns:repeat(2,minmax(0,1fr))}.panel,.metric{box-shadow:none;break-inside:avoid}.hero{min-height:145px;padding:20px}.hero:after,.glow:after{opacity:.45}.panel{padding:14px}.metrics{gap:6px}.metric{padding:9px}.metric strong{font-size:17px}.site{padding:12px}.site svg{max-height:145px}.section-title{margin-top:5px}.sources{padding:13px}details:not([open])>*:not(summary){display:none}.disclaimer,footer{font-size:8pt}}
  </style>
</head>
<body><main class="report">
  <header class="panel hero"><div><div class="brand">ISOTHERM · LOCAL TEMPERATURE INTELLIGENCE</div><h1>${esc(brief.companyName)}<br>Heat brief</h1><p class="subtitle">${esc(brief.vertical)} · ${brief.sites.length} site${brief.sites.length === 1 ? '' : 's'}</p></div><p class="generated">Report generated ${esc(formatDate(brief.generatedAt))}</p></header>
  <section class="panel summary"><div class="summary-copy"><p class="eyebrow">THE DATA AT A GLANCE</p><h2>${allReadings.length} hourly samples across ${first && last ? esc(durationLabel(orderedReadings)) : 'an unavailable window'}</h2><p class="provenance-intro">${esc(sourceCaveat)}</p></div><div class="summary-date"><strong>Retrieved</strong><br>${esc(fetchedLabel)}<br><strong>Sample window (UTC)</strong><br>${first && last ? `${esc(formatDate(first.timestamp))} → ${esc(formatDate(last.timestamp))}` : 'Unavailable'}</div></section>
  <section class="panel metrics-panel"><p class="eyebrow">SCREENING SUMMARY</p><h2>What stands out</h2><div class="metrics">${insightCards}</div></section>
  ${siteComparison}
  <h2 class="section-title">Site profiles</h2>${rows}
  <section class="panel talking-points"><p class="eyebrow">FOR THE SALES CONVERSATION</p><h2>Questions grounded in this sample</h2><ul><li>${locationPrompt}</li><li>${thresholdPrompt}</li><li>Ask whether the selected site list covers the facilities relevant to this discussion; this report does not discover offices from a company name.</li></ul></section>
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
