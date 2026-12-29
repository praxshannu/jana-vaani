import { route, json, badRequest } from '../lib/http.js';
import { sayIn } from '../lib/answer/citizenWords.js';
import { LANGUAGES } from '../lib/constants.js';
import { DISTRICT_NAMES } from '../lib/router/area.js';
import { reportById, reportList, reportView } from '../lib/reports/view.js';

// GET /api/reports: every report we hold, and what cannot be collected.
// GET /api/reports?id=...&language=te&district=Guntur: one report, explained.
export default route('GET', (request) => {
  const query = new URL(request.url).searchParams;
  const [id, language, district] = [query.get('id'), query.get('language') ?? 'en', query.get('district')];
  if (!Object.hasOwn(LANGUAGES, language)) return badRequest();
  if (!id) return json(reportList());
  const doc = reportById(id);
  if (!doc) return json({ error: 'notFound' }, 404);
  return json(reportView(doc, sayIn(language), { district: DISTRICT_NAMES.includes(district) ? district : null }));
});
