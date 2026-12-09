import { readdir, readFile } from 'node:fs/promises';
import yaml from 'js-yaml';
import { z } from 'zod';
const VerticalSchema=z.object({id:z.string(),displayName:z.string(),thresholdC:z.number().optional(),temperatureThresholdC:z.number().optional(),sensitiveHours:z.array(z.number()),tone:z.string(),recommendations:z.array(z.string()),emailSubject:z.string()});
export type Vertical=z.infer<typeof VerticalSchema>&{thresholdC:number};
export async function loadVertical(id:string,dir='verticals'):Promise<Vertical>{const raw=yaml.load(await readFile(`${dir}/${id}.yaml`,'utf8'));const v=VerticalSchema.parse(raw); return {...v,thresholdC:v.thresholdC??v.temperatureThresholdC??30};}
export async function listVerticals(dir='verticals'):Promise<Vertical[]>{const files=(await readdir(dir)).filter(f=>f.endsWith('.yaml'));return Promise.all(files.map(f=>loadVertical(f.slice(0,-5),dir)));}
