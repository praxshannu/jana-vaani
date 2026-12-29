// How a message is answered, in order. Each step returns a response, or null to pass it on.
import { aiReply } from './answer/ai.js';
import { connectFromBefore } from './answer/connect.js';
import { citizenReply, withStateFigure } from './answer/citizen.js';
import { withDecision } from './answer/decision.js';
import { safetyReply } from './answer/safety.js';
import { settledReply } from './answer/settled.js';
import { explainReply } from './answer/explain.js';
import { readTurn } from './answer/turn.js';
import { villageReply } from './answer/village.js';

export { replyRules } from './answer/write.js';

const withVillage = (turn) => {
  const reply = villageReply(turn);
  return reply && withStateFigure(turn, reply);
};

export async function answer(input) {
  const turn = readTurn(input);
  const reply = safetyReply(turn) ?? connectFromBefore(turn) ?? citizenReply(turn) ?? explainReply(turn) ?? settledReply(turn) ?? withVillage(turn) ?? (await aiReply(turn));
  return withDecision(turn, reply);
}
