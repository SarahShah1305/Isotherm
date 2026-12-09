import type { Brief } from '../core/types.js';
export interface NarrativeProvider { writeNarrative(brief:Brief):Promise<string>; }
