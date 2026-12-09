import { mkdir, writeFile, copyFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { loadVertical } from './verticals.js';

export async function scaffoldDemo(verticalId: string, out: string): Promise<string> {
  const vertical = await loadVertical(verticalId);
  const dir = resolve(out);
  await mkdir(join(dir, '.cursor', 'rules'), { recursive: true });
  const files: Record<string, string> = {
    'README.md': `# Isotherm ${vertical.displayName} demo\n\nStandalone starter for a local Isotherm ${vertical.displayName.toLowerCase()} demo.\n\nRun npm install, then npm run demo. Readings use fixtures; no API key is needed.\n`,
    'AGENTS.md': 'Use TypeScript, npm, and the Isotherm mock fixture. Validate external data. Never let an LLM generate temperature values; all FortyGuard-specific code lives in src/fortyguard/.\n',
    'CLAUDE.md': '# Isotherm project guidance\n\nRun npm install, npm test, npm run lint, npm run build, and npm run demo. Keep demo data local and never commit secrets.\n',
    '.cursor/rules/isotherm.mdc': '---\ndescription: Isotherm demo conventions\nalwaysApply: true\n---\nUse the mock provider by default. Never let an LLM generate temperature values; all FortyGuard-specific code lives in src/fortyguard/.\n',
    'package.json': JSON.stringify({ name: 'isotherm', private: true, version: '0.1.0', scripts: { demo: 'node demo.mjs' } }, null, 2) + '\n',
    'demo.mjs': "import {readFile,writeFile} from 'node:fs/promises';\nconst fixture=JSON.parse(await readFile(new URL('./mock-data.json',import.meta.url),'utf8'));\nconst summary={demo:'Isotherm',vertical:'" + verticalId + "',sites:fixture.sites.map(site=>({name:site.name,peakC:Math.max(...site.hourly),provenance:'mock-data.json fixture'}))};\nawait writeFile('demo-output.json',JSON.stringify(summary,null,2));\nconsole.log(JSON.stringify(summary,null,2));\n",
    'example-prompts.md': `# Example prompts\n\n- Generate a heat brief for a public ${vertical.displayName.toLowerCase()} site using only provided mock data.\n- Summarize grounded operational considerations without adding temperature values.\n`,
  };
  for (const [name, body] of Object.entries(files)) await writeFile(join(dir, name), body);
  await copyFile('fixtures/seattle-logistics.json', join(dir, 'mock-data.json'));
  await copyFile(`verticals/${verticalId}.yaml`, join(dir, `${verticalId}.yaml`));
  return dir;
}
