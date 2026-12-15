export interface SessionUsage { input: number; output: number; reasoning: number; cacheRead: number; cacheWrite: number; cost: number; }
export interface TokenUsage { input: number; output: number; reasoning: number; cacheRead: number; cacheWrite: number; }
export function emptyUsage(): SessionUsage { return { input: -1, output: -1, reasoning: -1, cacheRead: -1, cacheWrite: -1, cost: -1 }; }
export function usageValue(value: Object | undefined): number { return typeof value === 'number' && Number.isFinite(value) && Number(value) >= 0 ? Number(value) : -1; }
export function tokenLabel(value: number): string { return value < 0 ? '未提供' : String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
export function costLabel(value: number): string { return value < 0 ? '未提供' : value === 0 ? '$0' : value < 0.000001 ? '<$0.000001' : '$' + value.toFixed(6); }
export function generationTokenCount(tokens: TokenUsage | undefined): number {
  if (!tokens) { return 0; }
  const output = tokens.output >= 0 ? tokens.output : 0;
  const reasoning = tokens.reasoning >= 0 ? tokens.reasoning : 0;
  return output + reasoning;
}
export function contextTokenCount(tokens: TokenUsage | undefined): number {
  if (!tokens) { return -1; }
  let total = 0; let known = false;
  if (tokens.input >= 0) { total += tokens.input; known = true; }
  if (tokens.output >= 0) { total += tokens.output; known = true; }
  if (tokens.reasoning >= 0) { total += tokens.reasoning; known = true; }
  if (tokens.cacheRead >= 0) { total += tokens.cacheRead; known = true; }
  if (tokens.cacheWrite >= 0) { total += tokens.cacheWrite; known = true; }
  return known ? total : -1;
}
export function durationMs(created: number | undefined, completed: number | undefined): number {
  if (!created || !completed || !Number.isFinite(created) || !Number.isFinite(completed) || completed <= created) { return 0; }
  return completed - created;
}
// OpenCode TUI measures generation speed from the first token to the last
// streamed token, excluding initial latency and post-stream completion time.
export function generationDurationMs(created: number | undefined, firstToken: number | undefined, streamed: number | undefined): number {
  if (!streamed || !Number.isFinite(streamed)) { return 0; }
  const start = firstToken && firstToken > 0 ? firstToken : created;
  if (!start || !Number.isFinite(start) || streamed <= start) { return 0; }
  return streamed - start;
}
export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) { return ''; }
  const seconds = ms / 1000;
  if (seconds < 60) { return seconds.toFixed(1) + 's'; }
  const minutes = Math.floor(seconds / 60); const rest = Math.floor(seconds % 60);
  if (minutes < 60) { return minutes + 'm ' + (rest < 10 ? '0' : '') + rest + 's'; }
  const hours = Math.floor(minutes / 60); const mins = minutes % 60;
  return hours + 'h ' + (mins < 10 ? '0' : '') + mins + 'm';
}
export function tokenRate(tokens: TokenUsage | undefined, generationMs: number): number {
  const generated = generationTokenCount(tokens);
  if (generationMs <= 0 || generated <= 0) { return -1; }
  return generated / (generationMs / 1000);
}
export function formatRate(rate: number): string {
  if (!Number.isFinite(rate) || rate < 0) { return ''; }
  return rate.toFixed(1) + ' tok/s';
}
export function formatCompactTokens(value: number): string {
  if (!Number.isFinite(value) || value < 0) { return '未提供'; }
  const rounded = Math.round(value);
  if (rounded >= 1000000) { return (rounded / 1000000).toFixed(1) + 'M'; }
  if (rounded >= 1000) { return (rounded / 1000).toFixed(1) + 'K'; }
  return String(rounded);
}
export function contextSummary(tokens: TokenUsage | undefined, limit: number): string {
  const count = contextTokenCount(tokens);
  if (count < 0) { return ''; }
  const label = formatCompactTokens(count);
  if (limit <= 0 || !Number.isFinite(limit)) { return label; }
  const ratio = Math.max(0, Math.min(1, count / limit));
  return label + ' (' + Math.round(ratio * 100) + '%)';
}
export interface CompactRecord { id: string; state: string; error: string; }
export function compactLabel(state: string): string {
  switch (state) { case 'submitting': return '正在提交'; case 'queued': return '已提交，等待执行'; case 'running': return '正在压缩'; case 'completed': return '压缩已完成'; case 'failed': return '压缩失败'; case 'unknown': return '结果待核对'; default: return '暂无压缩记录'; }
}
