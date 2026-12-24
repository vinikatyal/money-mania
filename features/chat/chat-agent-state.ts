import { chatTopic, type ChatTopic } from './chat-replies.ts';

export type AgentMessage = { id: number; question: string; topic: ChatTopic; plan: boolean };
export type AgentConversation = { id: number; messages: AgentMessage[] };
export type AgentState = {
  scope: string;
  conversations: AgentConversation[];
  activeId: number;
  nextId: number;
  draft: string;
};
export type AgentAction =
  | { type: 'reset'; scope: string }
  | { type: 'draft'; text: string }
  | { type: 'send'; text: string; plan: boolean }
  | { type: 'new' }
  | { type: 'select'; id: number };

export function initialAgentState(scope: string): AgentState {
  return { scope, conversations: [{ id: 0, messages: [] }], activeId: 0, nextId: 1, draft: '' };
}

// Conversations live in memory only. Never persist questions or portfolio data in preferences.
export function agentReducer(state: AgentState, action: AgentAction): AgentState {
  if (action.type === 'reset') return initialAgentState(action.scope);
  if (action.type === 'draft') return { ...state, draft: action.text };
  if (action.type === 'select') {
    return state.conversations.some((item) => item.id === action.id)
      ? { ...state, activeId: action.id, draft: '' }
      : state;
  }
  if (action.type === 'new') {
    const empty = state.conversations.find((item) => !item.messages.length);
    if (empty) return { ...state, activeId: empty.id, draft: '' };
    return {
      ...state,
      conversations: [{ id: state.nextId, messages: [] }, ...state.conversations].slice(0, 20),
      activeId: state.nextId,
      nextId: state.nextId + 1,
      draft: '',
    };
  }
  const question = action.text.trim().slice(0, 2000);
  if (!question) return state;
  const message = { id: state.nextId, question, topic: chatTopic(question), plan: action.plan };
  return {
    ...state,
    conversations: state.conversations.map((item) =>
      item.id === state.activeId
        ? { ...item, messages: [...item.messages, message].slice(-50) }
        : item,
    ),
    nextId: state.nextId + 1,
    draft: '',
  };
}
