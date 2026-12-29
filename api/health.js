import { route, json } from '../lib/http.js';
import { allRecords, lastUpdated } from '../lib/records.js';

export default route('GET', () => json({ ok: true, lastUpdated, records: allRecords.length }));
