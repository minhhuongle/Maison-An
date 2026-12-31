export type LocalStatus = 'offline' | 'ready';
const service = 'http://127.0.0.1:4787';
const local = import.meta.env?.DEV && import.meta.env.MODE !== 'showcase' &&
  ['localhost', '127.0.0.1'].includes(location.hostname);
export function validPerspective(item: unknown, agentId: string): item is { agentId: string; perspective: string } {
  if (!item || typeof item !== 'object') return false;
  const value = item as Record<string, unknown>;
  return value.agentId === agentId && typeof value.perspective === 'string' &&
    value.perspective.trim().length > 0 && value.perspective.length <= 500 && !/[0-9<>]/.test(value.perspective);
}
export const localProvider = {
  async health(): Promise<LocalStatus> {
    if (!local) return 'offline';
    try {
      const response = await fetch(service + '/health', { signal:AbortSignal.timeout(2200), credentials:'omit', cache:'no-store' });
      return response.ok && (await response.json()).ready === true ? 'ready' : 'offline';
    } catch { return 'offline'; }
  },
  async answer(question: string, agentId: string, evidence: string, language: string, signal: AbortSignal) {
    if (!local) return undefined;
    try {
      const response = await fetch(service + '/perspective', { method:'POST', headers:{'Content-Type':'application/json'},
        credentials:'omit', cache:'no-store', signal:AbortSignal.any([signal,AbortSignal.timeout(16_000)]),
        body:JSON.stringify({ question, agentId, evidence, language }) });
      if (!response.ok) return undefined;
      const item: unknown = await response.json();
      return validPerspective(item,agentId) ? item.perspective.trim() : undefined;
    } catch { return undefined; }
  },
};
