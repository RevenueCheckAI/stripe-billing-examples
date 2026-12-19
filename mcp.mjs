// Local, read-only MCP over stdio. No credentials, external data or network calls.
import { once } from 'node:events';
import { listScenarios, runScenario } from './engine.mjs';

const serverInfo = { name: 'revenuecheck', version: '0.1.0' };
const capabilities = { tools: { listChanged: false } };
const instructions = 'Use synthetic billing examples to design regression tests. No app or payment account is checked. Never submit secrets, code or customer information.';
const modern = '2026-07-28';
const legacy = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const supportedVersions = [modern, ...legacy];
const prefix = 'io.modelcontextprotocol/';
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const annotations = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

function createDispatcher() {
  const catalog = listScenarios();
  const ids = catalog.map(entry => entry.scenario);
  const tools = [
    {
      name: 'list_billing_scenarios',
      description: 'List available synthetic billing scenarios, their expected results and suggested checks. Takes no arguments.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      annotations
    },
    {
      name: 'compare_billing_scenario',
      description: 'Replay one fictional billing scenario locally. Compare its intentionally failing and corrected outcomes under the same rule.',
      inputSchema: {
        type: 'object',
        properties: { scenario: { type: 'string', enum: ids } },
        required: ['scenario'],
        additionalProperties: false
      },
      annotations
    }
  ];
  let sessionVersion;
  return request => {
    const { id, method, params = {} } = isObject(request) ? request : {};
    const validId = typeof id === 'string' || Number.isSafeInteger(id);
    const envelope = { jsonrpc: '2.0', id: validId ? id : null };
    const error = (code, message, data) => ({ ...envelope, error: { code, message, data } });
    if (request?.jsonrpc !== '2.0' || typeof method !== 'string' || !method) {
      return error(-32600, 'Invalid Request');
    }
    // Notifications, including notifications/initialized, never receive replies.
    if (id === undefined) return;
    if (!validId) return error(-32600, 'Invalid request id');
    if (!isObject(params) || (params._meta !== undefined && !isObject(params._meta))) {
      return error(-32602, 'Expected object parameters');
    }
    const metadata = params._meta ?? {};
    const version = metadata[prefix + 'protocolVersion'];
    const clientCaps = metadata[prefix + 'clientCapabilities'];
    const perRequest = version !== undefined || clientCaps !== undefined || method === 'server/discover';
    const result = value => ({
      ...envelope,
      result: perRequest ? { resultType: 'complete', _meta: { [prefix + 'serverInfo']: serverInfo }, ...value } : value
    });
    if (perRequest) {
      if (typeof version !== 'string' || !isObject(clientCaps)) {
        return error(-32602, 'Provide protocolVersion and clientCapabilities in MCP request metadata.');
      }
      if (version !== modern) {
        return error(-32022, 'Unsupported protocol version', { requested: version, supported: supportedVersions });
      }
      if (method === 'server/discover') return result({ supportedVersions, capabilities, instructions });
    } else if (method === 'initialize') {
      if (typeof params.protocolVersion !== 'string' || !isObject(params.capabilities) ||
          typeof params.clientInfo?.name !== 'string' || typeof params.clientInfo?.version !== 'string') {
        return error(-32602, 'Provide protocolVersion, capabilities and clientInfo.');
      }
      sessionVersion = legacy.includes(params.protocolVersion) ? params.protocolVersion : legacy[0];
      return result({ protocolVersion: sessionVersion, capabilities, serverInfo, instructions });
    } else if (!sessionVersion && method !== 'ping') {
      return error(-32602, 'Initialize first or include MCP request metadata.');
    }

    if (method === 'ping') return result({});
    if (method === 'tools/list') {
      if (params.cursor) return error(-32602, 'No additional tool pages.');
      return result({ tools });
    }
    if (method !== 'tools/call') return error(-32601, 'Method not found');
    if (!tools.some(tool => tool.name === params.name)) return error(-32602, 'Unknown tool');
    const args = params.arguments === undefined ? {} : params.arguments;
    const validationError = text => result({ isError: true, content: [{ type: 'text', text }] });
    if (!isObject(args)) return validationError('Provide an object of tool arguments.');
    let data;
    if (params.name === 'list_billing_scenarios') {
      if (Object.keys(args).length) return validationError('Listing scenarios takes no arguments.');
      data = { simulation: true, scenarios: catalog };
    } else {
      if (Object.keys(args).length !== 1 || !Object.hasOwn(args, 'scenario') || !ids.includes(args.scenario)) {
        return validationError('Provide just a scenario ID returned by list_billing_scenarios.');
      }
      try {
        data = runScenario(args.scenario);
      } catch {
        return validationError('The simulated example could not run.');
      }
    }
    const output = { isError: false, content: [{ type: 'text', text: JSON.stringify(data) }] };
    if (perRequest || sessionVersion >= '2025-06-18') output.structuredContent = data;
    return result(output);
  };
}

// Bound memory even when a client sends a very long unterminated line.
async function* frames(input) {
  const limit = 65536;
  let pending = '', overflow = false;
  input.setEncoding('utf8');
  for await (const chunk of input) {
    let offset = 0;
    while (offset < chunk.length) {
      const newline = chunk.indexOf('\n', offset);
      const end = newline === -1 ? chunk.length : newline;
      if (pending.length + end - offset > limit) overflow = true;
      if (!overflow) pending += chunk.slice(offset, end);
      if (newline === -1) break;
      yield overflow ? null : pending.trim();
      offset = newline + 1;
      pending = '';
      overflow = false;
    }
  }
  if (overflow || pending.length) yield overflow ? null : pending.trim();
}

export async function startMcp() {
  const dispatch = createDispatcher();
  for await (const line of frames(process.stdin)) {
    if (line === '') continue;
    let response;
    if (line === null) {
      response = { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Request exceeds the line limit.' } };
    } else {
      try {
        response = dispatch(JSON.parse(line));
      } catch (err) {
        const error = err instanceof SyntaxError
          ? { code: -32700, message: 'Parse error' }
          : { code: -32603, message: 'Internal error' };
        response = { jsonrpc: '2.0', id: null, error };
      }
    }
    if (response && !process.stdout.write(JSON.stringify(response) + '\n')) {
      await once(process.stdout, 'drain');
    }
  }
}
