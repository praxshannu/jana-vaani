// How a message is answered, in order. Each step returns a response, or null to pass it on.
import { aiReply } from './answer/ai.js';
import { connectFromBefore } from './answer/connect.js';
import { withDecision } from './answer/decision.js';
import { safetyReply } from './answer/safety.js';
import { settledReply } from './answer/settled.js';
import { readTurn } from './answer/turn.js';
import { villageReply } from './answer/village.js';

export { replyRules } from './answer/write.js';

export async function answer(input) {
  const turn = readTurn(input);
  const reply = safetyReply(turn) ?? connectFromBefore(turn) ?? settledReply(turn) ?? villageReply(turn) ?? (await aiReply(turn));
  return withDecision(turn, reply);
}
