/** Extension or synthetic keydown events may omit the key entirely. */
export function isPrivacyShortcut(
  event: Partial<
    Pick<
      KeyboardEvent,
      'key' | 'metaKey' | 'ctrlKey' | 'altKey' | 'repeat' | 'isComposing' | 'defaultPrevented'
    >
  >,
  editing: boolean,
): boolean {
  return (
    typeof event.key === 'string' &&
    event.key.toLowerCase() === 'p' &&
    !editing &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.altKey &&
    !event.repeat &&
    !event.isComposing &&
    !event.defaultPrevented
  );
}
