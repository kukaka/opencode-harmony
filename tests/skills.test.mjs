import { ts } from './helpers/typescript.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import vm from 'node:vm';
const root = resolve(import.meta.dirname, '..');

class Encoder { encodeInto(value) { return new TextEncoder().encode(value); } }
class Decoder { decodeToString(value, options) { return new TextDecoder().decode(value, options); } }
class Base64 { encodeToStringSync(bytes) { return Buffer.from(bytes).toString('base64'); } }
const httpMock = {
  RequestMethod: { GET: 'GET', POST: 'POST', DELETE: 'DELETE', PATCH: 'PATCH', PUT: 'PUT' }, HttpDataType: { STRING: 0 },
  createHttp: () => ({ request: async () => ({ responseCode: 200, result: '{}' }), destroy() {}, on() {}, requestInStream: async () => 200 })
};
const modules = new Map([
  ['@kit.NetworkKit', { http: httpMock }],
  ['@kit.ArkTS', { util: { TextEncoder: Encoder, TextDecoder: Decoder, Base64Helper: Base64 } }],
  ['@kit.BasicServicesKit', {}], ['@kit.AbilityKit', {}], ['../data/Storage', { Storage: class {} }]
]);
function load(file, key) {
  const exports = {};
  const code = ts.transpileModule(readFileSync(resolve(root, file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, experimentalDecorators: true }
  }).outputText;
  vm.runInNewContext(code, { exports, require: name => {
    if (!modules.has(name)) throw new Error('Unmocked platform dependency: ' + name);
    return modules.get(name);
  }, Observed: value => value, setTimeout: () => -1, clearTimeout() {}, setInterval: () => -1, clearInterval() {},
  console, Error, Map, Set, Date, Math, JSON });
  modules.set(key, exports);
  return exports;
}
load('entry/src/main/ets/domain/Attachments.ts', '../domain/Attachments');
load('entry/src/main/ets/domain/Core.ts', '../domain/Core');
modules.set('./Core', modules.get('../domain/Core'));
load('entry/src/main/ets/domain/Agents.ts', '../domain/Agents');
load('entry/src/main/ets/domain/SessionUsage.ts', '../domain/SessionUsage');
load('entry/src/main/ets/domain/TranscriptExport.ts', '../domain/TranscriptExport');
load('entry/src/main/ets/domain/MessageBookmarks.ts', '../domain/MessageBookmarks');
load('entry/src/main/ets/domain/PromptTemplates.ts', '../domain/PromptTemplates');
load('entry/src/main/ets/domain/ModelSelection.ts', '../domain/ModelSelection');
load('entry/src/main/ets/domain/Connections.ts', '../domain/Connections');
load('entry/src/main/ets/domain/Notifications.ts', '../domain/Notifications');
load('entry/src/main/ets/data/DedicatedTrust.ets', './DedicatedTrust');
const skills = load('entry/src/main/ets/domain/Skills.ts', '../domain/Skills');
load('entry/src/main/ets/domain/SessionTitles.ts', '../domain/SessionTitles');
const protocol = load('entry/src/main/ets/data/Protocol.ets', '../data/Protocol');
load('entry/src/main/ets/presentation/ProviderStore.ets', './ProviderStore');
const { AppStore } = load('entry/src/main/ets/presentation/AppStore.ets', 'store');

let count = 0;
async function test(name, run) { await run(); count++; console.log('PASS ' + name); }

const catalog = [
  { id: 'git-release', name: 'Git Release', description: 'changelog and tags', autoinvoke: true },
  { id: 'release-notes', name: 'Release Notes', description: 'write notes', autoinvoke: false },
  { id: 'review', name: 'Code Review', description: 'inspect a diff', autoinvoke: true }
];

await test('@ is recognised at a word boundary and tracks the token around the caret', () => {
  assert.deepEqual({ ...skills.parseSkillMention('hello @git', 10) }, { start: 6, end: 10, query: 'git' });
  assert.deepEqual({ ...skills.parseSkillMention('hello @github', 10) }, { start: 6, end: 13, query: 'git' });
  assert.deepEqual({ ...skills.parseSkillMention('@', 1) }, { start: 0, end: 1, query: '' });
  assert.deepEqual({ ...skills.parseSkillMention('a @b @', 6) }, { start: 5, end: 6, query: '' });
  assert.equal(skills.parseSkillMention('mail@example.com', 8), undefined);
  assert.equal(skills.parseSkillMention('a@b', 2), undefined);
  assert.equal(skills.parseSkillMention('a@b', 3), undefined);
  assert.equal(skills.parseSkillMention('@a@b', 4), undefined);
  assert.equal(skills.parseSkillMention('plain text', 4), undefined);
});

await test('matching favours exact and prefix IDs and ignores separators', () => {
  assert.equal(skills.skillMatches(catalog, 'git-release')[0].id, 'git-release');
  assert.equal(skills.skillMatches(catalog, 'rel')[0].id, 'release-notes');
  assert.equal(skills.skillMatches(catalog, 'git rel')[0].id, 'git-release');
  assert.equal(skills.skillMatches(catalog, 'CHANGELOG')[0].id, 'git-release');
  assert.equal(skills.skillMatches(catalog, 'nothing').length, 0);
  assert.equal(skills.skillMatches(catalog, '', 2).length, 2);
});

await test('selection replaces the partial token on both sides of the caret without reopening it', () => {
  const middle = skills.parseSkillMention('please @gi  now', 10);
  const inserted = skills.insertSkillMention('please @gi  now', middle, 'git-release');
  assert.equal(inserted.text, 'please @git-release  now');
  assert.equal(inserted.caret, 20);
  assert.equal(skills.parseSkillMention(inserted.text, inserted.caret), undefined);
  const end = skills.insertSkillMention('use @gi', skills.parseSkillMention('use @gi', 7), 'git-release');
  assert.equal(end.text, 'use @git-release ');
  assert.equal(end.caret, 17);
  assert.equal(skills.parseSkillMention(end.text, end.caret), undefined);
  assert.equal(skills.insertSkillMention('@x', skills.parseSkillMention('@x', 2), 'bad id').text, '@badid ');
});

await test('skill protocol keeps only safe display fields and encodes the project scope', async () => {
  const api = new protocol.Protocol({ url: 'https://example.com' }, '');
  let path = '';
  api.request = async requestPath => {
    path = requestPath;
    return { data: [
      { id: 'git-release', name: 'Git Release', description: 'release helper', autoinvoke: false, path: '/private/SKILL.md', content: 'PRIVATE_SKILL_BODY' },
      { id: 'review', name: 'Review' },
      { id: '', name: 'Unnamed' },
      { id: 'git-release', name: 'Duplicate' }
    ] };
  };
  const rows = await api.skills('/repo 中文');
  assert.match(path, /^\/api\/skill\?location%5Bdirectory%5D=%2Frepo%20/);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].id, 'git-release'); assert.equal(rows[0].autoinvoke, false); assert.equal(rows[0].description, 'release helper');
  assert.equal(rows[1].name, 'Review'); assert.equal(rows[1].autoinvoke, true);
  assert.equal(JSON.stringify(rows).includes('PRIVATE_SKILL_BODY'), false);
  assert.equal(JSON.stringify(rows).includes('/private/'), false);
});

await test('store keeps skills project-scoped, reports unsupported servers and ignores stale reads', async () => {
  const store = new AppStore();
  store.directory = '/repo'; store.networkBlocked = false;
  store.api = { skills: async () => catalog };
  await store.loadSkills();
  assert.equal(store.skills.length, 3); assert.equal(store.skillsLoaded, true); assert.equal(store.skillError, '');

  let release;
  store.directory = '/other';
  store.api = { skills: () => new Promise(resolve => { release = resolve; }) };
  const stale = store.loadSkills();
  store.directory = '/repo-2';
  release([{ id: 'stale', name: 'Stale', description: '', autoinvoke: true }]);
  await stale;
  assert.equal(store.skills.some(item => item.id === 'stale'), false);

  store.directory = '/old-server'; store.skills = [];
  store.api = { skills: async () => { throw new protocol.ApiError(404, 'missing'); } };
  await store.loadSkills();
  assert.equal(store.skills.length, 0);
  assert.equal(store.skillsLoaded, true);
  assert.equal(store.skillError, '当前服务器未提供技能列表');
});

console.log(count + ' skill tests passed.');
