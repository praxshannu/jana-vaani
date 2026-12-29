// The place this deployment holds records for. Another village is added in data/place.json and
// data/records.json, with no code to change.
import { readFileSync } from 'node:fs';

export const PLACE = JSON.parse(readFileSync(new URL('../data/place.json', import.meta.url), 'utf8'));

const { village } = PLACE;
export const HOME_NAME = { ...village, tenglish: village.en };
// Every spelling of the village, for matching.
export const HOME = [village.en.toLowerCase(), village.te, village.hi].join('|');
