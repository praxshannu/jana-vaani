// The messages and the question being answered. The chat shows what the backend returns and never
// answers by itself.
import { useRef, useState } from 'react';
import { AppLanguage, ChatMessage, FIXED_GREETING, Memory, apiAsk, historyFrom, withoutExchange } from '../lib/janaVaani';

const greeting = (language: AppLanguage): ChatMessage => ({ id: 0, role: 'assistant', text: FIXED_GREETING[language], greeting: true });

export function useChat(language: AppLanguage, onLastUpdated: (when: string) => void) {
  const [messages, setMessages] = useState<ChatMessage[]>([greeting(language)]);
  const [busy, setBusy] = useState(false);
  const latest = useRef(messages);
  const nextId = useRef(1);
  const memory = useRef<Memory | null>(null); // kept in this page only, and gone with the chat
  const session = useRef(0); // changes when the chat is cleared, so late replies are dropped

  const show = (next: ChatMessage[]) => {
    latest.current = next;
    setMessages(next);
  };

  const clear = (next: AppLanguage) => {
    session.current += 1;
    memory.current = null;
    show([greeting(next)]);
    setBusy(false);
  };

  // The reply, or null when the chat was cleared while we waited.
  const ask = async (question: string, before = latest.current): Promise<ChatMessage | null> => {
    const mine = session.current;
    const history = historyFrom(before);
    show([...before, { id: nextId.current++, role: 'user', text: question }]);
    setBusy(true);

    const answer = await apiAsk(question, language, history, memory.current);
    if (mine !== session.current) return null;
    if (answer.decision) memory.current = answer.decision.memory;
    const reply: ChatMessage = {
      id: nextId.current++,
      role: 'assistant',
      text: answer.reply,
      amounts: answer.amounts,
      sources: answer.sources,
      office: answer.office,
      shareText: answer.shareText,
      nextSteps: answer.decision?.nextSteps,
      figures: answer.decision?.figures,
      uncertainty: answer.decision?.figures?.length ? answer.decision.uncertainty : undefined,
      reportId: answer.decision?.evidence?.find((e) => e.type === 'document' && !e.id?.startsWith('live-'))?.id,
      retry: answer.status === 'error' ? question : undefined,
    };
    show([...latest.current, reply]);
    setBusy(false);
    if (answer.lastUpdated) onLastUpdated(answer.lastUpdated);
    return reply;
  };

  // A question asked from a report is about that report, so the chat is told which one it is.
  const about = (next: Memory) => {
    memory.current = { ...memory.current, ...next };
  };

  const retry = (failed: ChatMessage) => ask(failed.retry!, withoutExchange(latest.current, failed.id));

  return { messages, busy, setBusy, ask, about, retry, clear, session };
}
