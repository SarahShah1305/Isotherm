import { z } from 'zod';

export const SiteSchema = z.object({name:z.string().min(1),lat:z.number().min(-90).max(90),lon:z.number().min(-180).max(180),inferred:z.boolean().default(false)});
export const ProspectSchema = z.object({companyName:z.string().min(1),website:z.string().url().optional(),sites:z.array(SiteSchema).max(5).optional(),vertical:z.string().default('logistics')});
export const ProvenanceSchema = z.object({id:z.string(),source:z.enum(['mock','fortyguard']),requestId:z.string(),fetchedAt:z.string().datetime(),endpoint:z.string(),params:z.record(z.unknown()),cached:z.boolean()});
export const ReadingSchema = z.object({siteName:z.string(),timestamp:z.string().datetime(),temperatureC:z.number().finite(),provenance:ProvenanceSchema});
export const InsightSchema = z.object({id:z.string(),label:z.string(),value:z.number(),unit:z.string(),description:z.string(),provenanceIds:z.array(z.string()).min(1)});
export const BriefSchema = z.object({companyName:z.string(),vertical:z.string(),generatedAt:z.string().datetime(),sites:z.array(z.object({name:z.string(),inferred:z.boolean().default(false),readings:z.array(ReadingSchema)})),insights:z.array(InsightSchema),narrative:z.string(),sources:z.array(ProvenanceSchema)});
export type Site=z.infer<typeof SiteSchema>; export type Prospect=z.infer<typeof ProspectSchema>; export type Provenance=z.infer<typeof ProvenanceSchema>; export type Reading=z.infer<typeof ReadingSchema>; export type Insight=z.infer<typeof InsightSchema>; export type Brief=z.infer<typeof BriefSchema>;
