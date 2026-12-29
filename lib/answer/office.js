// Which panchayat office handles a matter (PRD section 6).
import * as C from '../constants.js';

export function pickOffice(issueType, records) {
  if (issueType === 'other') return C.OFFICES.districtPanchayatOfficer;
  const poorWork = issueType === 'workIncomplete' || issueType === 'workQuality';
  if (poorWork && records.some((r) => r.agency === 'panchayatRajEngineering')) return C.OFFICES.panchayatRajEngineer;
  return C.OFFICES.panchayatSecretary;
}
