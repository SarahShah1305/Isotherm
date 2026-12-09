import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { ReadingSchema, type Reading, type Site } from '../core/types.js';
import type { TemperatureProvider } from './provider.js';
interface Fixture {sites:Array<{name:string;lat:number;lon:number;hourly:number[]}>}
export class MockProvider implements TemperatureProvider {
 readonly name='mock' as const; private fixture:Promise<Fixture>;
 constructor(path='fixtures/seattle-logistics.json'){this.fixture=readFile(path,'utf8').then(x=>JSON.parse(x) as Fixture);}
 async hourly(site:Site):Promise<Reading[]>{const f=await this.fixture; const match=f.sites.find(s=>s.name===site.name)??f.sites[0]!; const fetchedAt=new Date().toISOString(); const requestId=randomUUID(); return match.hourly.map((temperatureC,i)=>ReadingSchema.parse({siteName:site.name,timestamp:new Date(Date.now()+(i-6)*3600000).toISOString(),temperatureC,provenance:{id:`${requestId}-${i}`,source:'mock',requestId,fetchedAt,endpoint:'fixture:hourly',params:{lat:site.lat,lon:site.lon,hour:i},cached:false}}));}
 async current(site:Site):Promise<Reading>{const readings=await this.hourly(site); return readings[0]!;}
}
