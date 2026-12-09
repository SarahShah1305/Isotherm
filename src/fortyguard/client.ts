import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { z } from 'zod';

export const FORTYGUARD_MCP_URL = 'https://tos-mcp.app.fortyguard.com/mcp';
const ApiKeySchema = z.preprocess((value) => value === undefined ? '' : value, z.string().trim().min(1, 'Set FORTYGUARD_API_KEY in .env or the environment.'));
const ToolSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  inputSchema: z.record(z.unknown()).optional(),
});
const ToolListSchema = z.object({ tools: z.array(ToolSchema) });

export function validateFortyGuardApiKey(value: unknown): string {
  return ApiKeySchema.parse(value);
}

export async function checkFortyGuardMcp(apiKeyValue: unknown): Promise<string[]> {
  const apiKey = validateFortyGuardApiKey(apiKeyValue);
  const client = new Client({ name: 'isotherm', version: '0.1.0' }, { capabilities: {} });
  const transport = new StreamableHTTPClientTransport(new URL(FORTYGUARD_MCP_URL), {
    requestInit: { headers: { Authorization: `Bearer ${apiKey}` } },
  });
  try {
    await client.connect(transport);
    const tools = ToolListSchema.parse(await client.listTools());
    const names = tools.tools.map((tool) => tool.name);
    if (!names.includes('env_params')) {
      throw new Error('FortyGuard MCP connected, but the expected env_params tool was not listed.');
    }
    return names;
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (/401|403|unauthorized|forbidden/i.test(message)) {
      throw new Error('FortyGuard key rejected or access denied; check the FortyGuard dashboard.');
    }
    throw new Error('Could not verify the FortyGuard MCP connection. Check network access and the official MCP configuration; the key was not logged.');
  } finally {
    await client.close().catch(() => undefined);
  }
}
