// OpenCode gives untitled sessions a timestamped fallback and generates a real
// title after the first prompt. Keep that fallback out of the sidebar while
// still letting the server recognize the session as untitled.
const fallback = /^(New session|Child session) - \d{4}-\d{2}-\d{2}T[0-9:.]+Z$/;
const LEGACY_DEFAULT = '新的开发会话';

export function displaySessionTitle(title: string, parentID: string = ''): string {
  const value = title.trim();
  if (!value) { return parentID ? '子会话' : LEGACY_DEFAULT; }
  const match = value.match(fallback);
  if (match) { return match[1] === 'Child session' || parentID ? '子会话' : LEGACY_DEFAULT; }
  return value;
}

// Legacy app versions created every conversation with an explicit default title,
// which stops OpenCode from generating one. These sessions can be repaired by
// asking the server to generate the title again.
export function needsGeneratedTitle(title: string, parentID: string = ''): boolean {
  if (parentID) { return false; }
  const value = title.trim();
  return !value || value === LEGACY_DEFAULT || value === 'New session' || value === 'Child session' || fallback.test(value);
}

// Older app versions sent this exact custom title, so OpenCode no longer sees
// the session as untitled. Only those sessions need an explicit regeneration;
// fallback titles will be replaced by the server after the first prompt.
export function isLegacyDefaultTitle(title: string): boolean {
  return title.trim() === LEGACY_DEFAULT;
}
