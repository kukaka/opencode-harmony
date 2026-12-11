export interface SkillItem { id: string; name: string; description: string; autoinvoke: boolean; }
export interface SkillMention { start: number; end: number; query: string; }
export interface SkillInsertion { text: string; caret: number; }

export function closedSkillMention(): SkillMention { return { start: -1, end: -1, query: '' }; }

// Finds an @mention around the caret. Mentions start at the beginning of a word,
// so e-mail addresses and other embedded @ characters never open the picker.
export function parseSkillMention(text: string, caret: number): SkillMention | undefined {
  if (!text) { return undefined; }
  const position = Math.max(0, Math.min(Math.floor(caret), text.length));
  let start = position;
  while (start > 0 && !/\s/.test(text.charAt(start - 1))) { start--; }
  if (text.charAt(start) !== '@') { return undefined; }
  if (start > 0 && !/\s/.test(text.charAt(start - 1))) { return undefined; }
  let end = position;
  while (end < text.length && !/\s/.test(text.charAt(end))) { end++; }
  const query = text.slice(start + 1, position);
  if (query.indexOf('@') >= 0) { return undefined; }
  return { start: start, end: end, query: query };
}

function skillTerms(value: string): string {
  return value.toLowerCase().replace(/[-_/]+/g, ' ').replace(/\s+/g, ' ').trim();
}

// Exact IDs first, then ID/name prefixes, then any other field match. Hyphens,
// underscores and slashes are treated like spaces so "@git rel" finds git-release.
export function skillMatches(skills: SkillItem[], query: string, limit: number = 6): SkillItem[] {
  const needle = skillTerms(query.slice(0, 64));
  if (!needle) { return skills.slice(0, limit); }
  let exact: SkillItem | undefined = undefined;
  const prefix: SkillItem[] = [];
  const rest: SkillItem[] = [];
  skills.forEach((skill: SkillItem) => {
    if (!skill.id) { return; }
    const id = skillTerms(skill.id); const name = skillTerms(skill.name);
    const text = (id + ' ' + name + ' ' + skillTerms(skill.description)).trim();
    if (text.indexOf(needle) < 0) { return; }
    if (id === needle) { exact = skill; }
    else if (id.indexOf(needle) === 0 || name.indexOf(needle) === 0) { prefix.push(skill); }
    else { rest.push(skill); }
  });
  const result: SkillItem[] = exact ? [exact] : [];
  return result.concat(prefix, rest).slice(0, limit);
}

// Replaces the whole @token, including any partial text on both sides of the
// caret, and leaves the caret outside the token so the picker closes.
export function insertSkillMention(text: string, mention: SkillMention, id: string): SkillInsertion {
  const clean = id.replace(/[\s@]/g, '');
  if (mention.start < 0 || mention.end < mention.start || !clean) { return { text: text, caret: Math.max(0, mention.start) }; }
  const before = text.slice(0, mention.start);
  const after = text.slice(mention.end);
  const token = '@' + clean;
  const spacing = after.length ? '' : ' ';
  let caret = before.length + token.length + spacing.length;
  if (!spacing && after.length && /\s/.test(after.charAt(0))) { caret++; }
  return { text: before + token + spacing + after, caret: caret };
}
