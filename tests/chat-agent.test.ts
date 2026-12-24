import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agentReducer, initialAgentState } from '../features/chat/chat-agent-state.ts';

test('agent conversations retain turns when starting and reopening a session', () => {
  let state = initialAgentState('sample');
  assert.equal(agentReducer(state, { type: 'send', text: '  ', plan: false }), state);
  state = agentReducer(state, { type: 'draft', text: 'Explain my returns' });
  state = agentReducer(state, { type: 'send', text: state.draft, plan: true });
  assert.equal(state.draft, '');
  assert.equal(state.conversations[0].messages[0].topic, 'pnl');
  assert.equal(state.conversations[0].messages[0].plan, true);
  const first = state.activeId;
  state = agentReducer(state, { type: 'new' });
  assert.notEqual(state.activeId, first);
  assert.equal(agentReducer(state, { type: 'new' }).conversations.length, 2);
  state = agentReducer(state, { type: 'send', text: 'Import a statement', plan: false });
  state = agentReducer(state, { type: 'select', id: first });
  assert.equal(
    state.conversations.find((item) => item.id === first)?.messages[0].question,
    'Explain my returns',
  );
  assert.equal(agentReducer(state, { type: 'select', id: -1 }), state);
});

test('changing agent scope clears drafts, questions, and all previous conversations', () => {
  let state = initialAgentState('private-owner-a');
  state = agentReducer(state, { type: 'send', text: 'My portfolio value', plan: false });
  state = agentReducer(state, { type: 'draft', text: 'An unfinished private question' });
  assert.deepEqual(
    agentReducer(state, { type: 'reset', scope: 'locked' }),
    initialAgentState('locked'),
  );
});

test('agent bounds session memory and trims oversized input', () => {
  let state = initialAgentState('sample');
  for (let i = 0; i < 55; i++) {
    state = agentReducer(state, { type: 'send', text: `Portfolio ${i}`, plan: false });
  }
  assert.equal(state.conversations[0].messages.length, 50);
  assert.equal(state.conversations[0].messages[0].question, 'Portfolio 5');
  state = agentReducer(state, { type: 'send', text: 'a'.repeat(2100), plan: false });
  assert.equal(state.conversations[0].messages.at(-1)?.question.length, 2000);
  for (let i = 0; i < 25; i++) {
    state = agentReducer(state, { type: 'new' });
    state = agentReducer(state, { type: 'send', text: 'Portfolio', plan: false });
  }
  assert.equal(state.conversations.length, 20);
  assert.equal(new Set(state.conversations.map((item) => item.id)).size, 20);
});
