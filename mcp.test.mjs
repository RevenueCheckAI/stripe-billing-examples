import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('cli.mjs', import.meta.url));
const rpc = (id, method, params = {}) => ({ jsonrpc: '2.0', id, method, params });
const init = (protocolVersion = '2025-11-25') => rpc(1, 'initialize', {
  protocolVersion, capabilities: {}, clientInfo: { name: 'local-review', version: '1.0.0' }
});
const ready = rpc(undefined, 'notifications/initialized');
const listing = 'list_billing_scenarios';
const compare = 'compare_billing_scenario';
const call = (id, name, args) => rpc(id, 'tools/call', { name, arguments: args });
const meta = {
  'io.modelcontextprotocol/protocolVersion': '2026-07-28',
  'io.modelcontextprotocol/clientCapabilities': {}
};

function exchange(...requests) {
  const input = requests.map(r => typeof r === 'string' ? r : JSON.stringify(r)).join('\r\n') + '\n';
  const child = spawnSync(process.execPath, [cli, 'mcp'], {
    input, encoding: 'utf8', timeout: 10000, maxBuffer: 2 * 1024 * 1024
  });
  assert.ifError(child.error);
  assert.equal(child.status, 0, child.stderr);
  assert.equal(child.stderr, '');
  assert.ok(child.stdout.endsWith('\n'));
  const replies = child.stdout.trimEnd().split('\n').map(line => JSON.parse(line));
  for (const reply of replies) {
    assert.equal(reply.jsonrpc, '2.0');
    assert.notEqual('result' in reply, 'error' in reply);
  }
  return replies;
}

test('MCP legacy handshake, notification silence, ping and tool definitions', () => {
  const replies = exchange(init(), ready, rpc(0, 'ping'), rpc('tools', 'tools/list'));
  assert.deepEqual(replies.map(r => r.id), [1, 0, 'tools']);
  const [start, ping, tools] = replies.map(r => r.result);
  assert.deepEqual(start.serverInfo, { name: 'revenuecheck', version: '0.1.0' });
  assert.equal(start.protocolVersion, '2025-11-25');
  assert.deepEqual(Object.keys(start.capabilities), ['tools']);
  assert.deepEqual(ping, {});
  assert.deepEqual(tools.tools.map(t => t.name), [listing, compare]);
  for (const tool of tools.tools) {
    assert.equal(tool.annotations.readOnlyHint, true);
    assert.equal(tool.annotations.openWorldHint, false);
    assert.equal(tool.inputSchema.additionalProperties, false);
  }
  assert.deepEqual(tools.tools[1].inputSchema.required, ['scenario']);
});

test('MCP lists every local case and returns matched failure and correction', () => {
  const [, tools, list, pair] = exchange(init('2025-06-18'), ready, rpc(2, 'tools/list'),
    call(3, listing), call(4, compare, { scenario: 'credits' })).map(r => r.result);
  const ids = list.structuredContent.scenarios.map(s => s.scenario);
  assert.equal(new Set(ids).size, 20);
  assert.deepEqual(ids, tools.tools[1].inputSchema.properties.scenario.enum);
  for (const output of [list, pair]) {
    assert.equal(output.isError, false);
    assert.equal(output.structuredContent.simulation, true);
    assert.deepEqual(JSON.parse(output.content[0].text), output.structuredContent);
  }
  assert.deepEqual(pair.structuredContent.records.map(r => [r.fixture, r.status, r.expected, r.observed]), [
    ['original', 'fail', 100, 200], ['corrected', 'pass', 100, 100]
  ]);
});

test('MCP modern clients can use per-request metadata without a session', () => {
  const discover = rpc(1, 'server/discover', { _meta: meta });
  const list = rpc(2, 'tools/list', { _meta: meta });
  const access = rpc(3, 'tools/call', { _meta: meta, name: compare, arguments: { scenario: 'access' } });
  const [a, b, c] = exchange(access, discover, list);
  assert.deepEqual(a.result.structuredContent.records.map(r => r.observed), ['Free', 'Pro']);
  assert.ok(b.result.supportedVersions.includes('2026-07-28'));
  assert.equal(c.result.tools.length, 2);
  for (const reply of [a, b, c]) {
    assert.equal(reply.result.resultType, 'complete');
    assert.equal(reply.result._meta['io.modelcontextprotocol/serverInfo'].name, 'revenuecheck');
  }
});

test('MCP negotiates versions and handles missing protocol metadata', () => {
  const unsupported = { ...meta, 'io.modelcontextprotocol/protocolVersion': '2100-01-01' };
  const [a, b, c, d, e] = exchange(rpc(1, 'server/discover'), rpc(2, 'tools/list'),
    rpc(3, 'server/discover', { _meta: unsupported }), init('future'), rpc(4, 'initialize'));
  assert.equal(a.error.code, -32602);
  assert.equal(b.error.code, -32602);
  assert.equal(c.error.code, -32022);
  assert.equal(c.error.data.requested, '2100-01-01');
  assert.equal(d.result.protocolVersion, '2025-11-25');
  assert.equal(e.error.code, -32602);
});

test('MCP rejects invalid calls without echoing user arguments, then recovers', () => {
  const bad = [call(2, listing, { extra: 'do-not-echo' }), call(3, compare, {}),
    call(4, compare, { scenario: 'toString' }), call(5, compare, { scenario: 'all' }),
    call(6, compare, { scenario: 'credits', extra: 'do-not-echo' }), call(7, compare, null)];
  const [, unknown, unsupported, ...rest] = exchange(init(), ready, call('unknown', 'missing', {}),
    rpc('unsupported', 'prompts/list'), ...bad, call(8, compare, { scenario: 'credits' }));
  assert.equal(unknown.error.code, -32602);
  assert.equal(unsupported.error.code, -32601);
  assert.equal(rest.length, bad.length + 1);
  assert.equal(rest.pop().result.isError, false);
  assert.ok(rest.every(r => r.result.isError && r.result.content[0].type === 'text'));
  assert.ok(!JSON.stringify(rest).includes('do-not-echo'));
});

test('MCP framing recovers from invalid JSON, invalid envelopes and oversize lines', () => {
  const replies = exchange('{', null, [], rpc(null, 'ping'), 'x'.repeat(80000), rpc('ready', 'ping'));
  assert.deepEqual(replies.slice(0, -1).map(r => r.error.code), [-32700, -32600, -32600, -32600, -32600]);
  assert.deepEqual(replies.at(-1), { jsonrpc: '2.0', id: 'ready', result: {} });
});
