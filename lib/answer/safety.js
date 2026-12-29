// Replies decided by code, in this order, before any AI call (DECISIONS.md).
import * as C from '../constants.js';
import { isDanger, isPolitics, isSickAnimal, isVague } from '../safety.js';
import { fixed } from './respond.js';

export function safetyReply(turn) {
  const { clean } = turn;
  if (isDanger(clean)) return fixed(turn, C.DANGER);
  if (clean.includes('[removed]')) return fixed(turn, C.STOP_SHARING); // the voice route removes it first
  if (isSickAnimal(clean)) return fixed(turn, C.SICK_ANIMAL);
  if (isPolitics(clean)) return fixed(turn, C.OUT_OF_SCOPE, 'out_of_scope');
  if (isVague(clean)) return fixed(turn, C.FOLLOW_UP);
  return null;
}
