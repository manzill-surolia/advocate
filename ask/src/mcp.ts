// The MCP connector (mcp/, the Worker advocate-mcp), called Worker to Worker over a service binding.
// The connector is stateless (createMcpHandler), so one JSON-RPC `tools/call` POST is a whole call.

/** What a service binding offers. */
export interface Fetcher {
  fetch(input: Request | string, init?: RequestInit): Promise<Response>;
}

export interface SearchHit {
  id: string;
  title: string;
  url: string;
  snippet: string;
}

export interface FetchedItem {
  id: string;
  title: string;
  text: string;
  url: string;
  metadata: { act: string; kind: string; counterparts: string[]; change?: string };
}

/** The protocol version this Worker speaks; the connector's SDK accepts it. */
const PROTOCOL = '2025-06-18';
let next = 0;

/**
 * Calls one of the connector's tools and gives its structured result, or undefined if the tool
 * reported an error (an id not found) or the call failed. `ip` is the reader's: the connector's rate
 * limit is per IP.
 */
export async function callTool<T>(mcp: Fetcher, name: string, args: Record<string, unknown>, ip: string): Promise<T | undefined> {
  const id = ++next;
  let response: Response;
  try {
    response = await mcp.fetch('https://advocate-mcp/mcp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        'MCP-Protocol-Version': PROTOCOL,
        'CF-Connecting-IP': ip,
      },
      body: JSON.stringify({ jsonrpc: '2.0', id, method: 'tools/call', params: { name, arguments: args } }),
    });
  } catch {
    return undefined;
  }
  if (!response.ok) return undefined;
  const message = await readMessage(response, id);
  const result = message?.result as { isError?: boolean; structuredContent?: T } | undefined;
  if (!result || result.isError) return undefined;
  return result.structuredContent;
}

/** The JSON-RPC answer, whether the connector sent it as JSON or as server-sent events. */
async function readMessage(response: Response, id: number): Promise<{ result?: unknown } | undefined> {
  const body = await response.text();
  if ((response.headers.get('Content-Type') ?? '').includes('text/event-stream')) {
    for (const line of body.split('\n')) {
      if (!line.startsWith('data:')) continue;
      try {
        const message = JSON.parse(line.slice(5)) as { id?: number; result?: unknown };
        if (message.id === id) return message;
      } catch {
        // not JSON: another event
      }
    }
    return undefined;
  }
  try {
    return JSON.parse(body) as { result?: unknown };
  } catch {
    return undefined;
  }
}
