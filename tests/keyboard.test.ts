import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPrivacyShortcut } from '../lib/utils/keyboard.ts';

test('privacy shortcut ignores incomplete, composing, repeated and editing events', () => {
  assert.equal(isPrivacyShortcut({}, false), false);
  assert.equal(isPrivacyShortcut({ key: undefined }, false), false);
  assert.equal(isPrivacyShortcut({ key: 'P' }, false), true);
  assert.equal(isPrivacyShortcut({ key: 'p' }, true), false);
  assert.equal(isPrivacyShortcut({ key: 'p', repeat: true }, false), false);
  assert.equal(isPrivacyShortcut({ key: 'p', isComposing: true }, false), false);
  assert.equal(isPrivacyShortcut({ key: 'p', ctrlKey: true }, false), false);
  assert.equal(isPrivacyShortcut({ key: 'p', defaultPrevented: true }, false), false);
  assert.equal(isPrivacyShortcut({ key: 'a' }, false), false);
});
