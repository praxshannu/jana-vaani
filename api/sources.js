import { route, json } from '../lib/http.js';
import { collectionStatus, loadAll } from '../lib/admin.js';

// Public facts about public sources, read only. Approving a document is done in the repository.
export default route('GET', () => json(collectionStatus(loadAll())));
