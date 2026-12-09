import type { Reading, Site } from '../core/types.js';
export interface TemperatureProvider { readonly name:'mock'|'fortyguard'; current(site:Site):Promise<Reading>; hourly(site:Site):Promise<Reading[]>; }
