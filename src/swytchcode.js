const { Client } = require("@modelcontextprotocol/sdk/client/index.js");
const { SSEClientTransport } = require("@modelcontextprotocol/sdk/client/sse.js");

const MCP_URL = "http://127.0.0.1:5476/sse";

let client = null;

async function getClient() {
  if (client) return client;

  client = new Client({
    name: "supportpilot",
    version: "1.0.0",
  });

  const transport = new SSEClientTransport(new URL(MCP_URL), {
    requestInit: {
      headers: {
        Authorization: `Bearer ${process.env.SWY_MCP_TOKEN}`,
      },
    },
  });

  await client.connect(transport);

  console.log("🔌 Connected to Swytchcode MCP");

  return client;
}

async function swyExec(method, params = {}) {
  const mcp = await getClient();

  console.log(`🔧 MCP exec: ${method}`);

  const result = await mcp.callTool({
    name: "swytchcode_exec",
    arguments: {
      tool: method,
      args: params,
    },
  });

  if (result.isError) {
    throw new Error(
      result.content
        ?.map((item) => item.text || "")
        .join("\n") || "Swytchcode MCP execution failed"
    );
  }

  return result;
}

module.exports = {
  swyExec,
};