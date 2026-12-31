import { createServer } from 'node:http';

const model = process.env.MAISONAN_SIM_MODEL || 'qwen3:4b';
const ollama = 'http://127.0.0.1:11434';
const origins = new Set((process.env.MAISONAN_SIM_ORIGINS ||
  'http://localhost:5173,http://localhost:14602,http://localhost:4173,http://127.0.0.1:4173,http://127.0.0.1:14677')
  .split(',').map(item => item.trim()));
const role = ['executive assistant','front office','housekeeping','food and beverage','rooftop services','customer experience',
  'finance','facilities','sales and marketing','brand','human resources','market research','meeting secretary'];
let occupied = false;
const schema = { type:'object', required:['agentId','perspective'], additionalProperties:false, properties:{
  agentId:{type:'string'},perspective:{type:'string',maxLength:500},
} };

async function input(request) {
  let text = '';
  for await (const chunk of request) {
    text += chunk.toString();
    if (Buffer.byteLength(text) > 4000) throw new RangeError();
  }
  const value = JSON.parse(text);
  if (!value || typeof value !== 'object' || !/^SIM-H(?:[0-9]|1[0-2])$/.test(value.agentId) ||
      !['vi','en'].includes(value.language) || typeof value.question !== 'string' || value.question.length > 300 ||
      typeof value.evidence !== 'string' || value.evidence.length > 700 || /[@]|[0-9 ()+.-]{9,}/.test(value.question)) throw new TypeError();
  return value;
}
const send = (response, status, body) => {
  if (!response.destroyed) { response.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'}); response.end(JSON.stringify(body)); }
};
const server = createServer(async (request, response) => {
  const { origin } = request.headers;
  if (origin && !origins.has(origin)) { send(response,403,{}); return; }
  if (origin) {
    response.setHeader('Access-Control-Allow-Origin',origin);
    response.setHeader('Vary','Origin');
    response.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');
    response.setHeader('Access-Control-Allow-Headers','Content-Type');
  }
  if (request.method === 'OPTIONS') { response.writeHead(204).end(); return; }
  if (request.method === 'GET' && request.url === '/health') {
    try {
      const answer = await fetch(ollama + '/api/tags',{ signal:AbortSignal.timeout(1300) });
      const catalog = await answer.json();
      send(response,200,{ready:answer.ok && Array.isArray(catalog.models) && catalog.models.some(item => item.name === model)});
    } catch { send(response,200,{ready:false}); }
    return;
  }
  if (request.method !== 'POST' || request.url !== '/perspective') { send(response,404,{}); return; }
  if (!/^application\/json(?:;|$)/i.test(request.headers['content-type'] ?? '')) { send(response,415,{}); return; }
  if (occupied) { send(response,429,{}); return; }
  occupied = true;
  const abort = new AbortController();
  response.on('close', () => abort.abort());
  try {
    const value = await input(request);
    const duty = role[Number(value.agentId.slice(5))];
    const messages = [{role:'system',content:`You are the fictional ${duty} in a hotel simulator. Write one short qualitative trade-off, no numbers, markup, secret, code, commands or tool calls. Use ${value.language === 'vi' ? 'Vietnamese' : 'English'}. Financial values are owned by the simulation and must not be repeated. Only the human manager can approve. Output JSON with agentId exactly ${value.agentId} and perspective.`},
      {role:'user',content:JSON.stringify({question:value.question,fictionalEvidence:value.evidence})}];
    const upstream = await fetch(ollama + '/api/chat', { method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({model,messages,format:schema,stream:false,think:false,options:{num_predict:185}}),
      signal:AbortSignal.any([abort.signal,AbortSignal.timeout(14_000)]) });
    if (!upstream.ok) { send(response,503,{}); return; }
    const output = JSON.parse((await upstream.json()).message.content);
    if (output.agentId !== value.agentId || typeof output.perspective !== 'string' || !output.perspective.trim() ||
        output.perspective.length > 500 || /[0-9<>]/.test(output.perspective)) { send(response,422,{}); return; }
    send(response,200,{agentId:output.agentId,perspective:output.perspective.trim()});
  } catch (error) { send(response,error instanceof SyntaxError || error instanceof TypeError || error instanceof RangeError ? 400 : 503,{}); }
  finally { occupied = false; }
});
server.requestTimeout = 16_000;
server.listen(4787,'127.0.0.1',() => process.stdout.write('Maison An simulation AI: http://127.0.0.1:4787\n'));
