const { swyExec } = require("./swytchcode");

const {
  analyzeSupportEmail,
  generateReply,
} = require("./gemini");

const NOTION_PAGE_ID = process.env.NOTION_KB_PAGE_ID;

/**
 * Parse the response returned by swytchcode_exec through MCP.
 *
 * Swytchcode returns the actual API response inside:
 * result.content[].text
 *
 * The text also contains:
 * 🔐 Running live - Provider (production)
 *
 * so we remove that log before parsing JSON.
 */
function parseMcpOutput(result) {
  if (!result) {
    throw new Error("Empty response from Swytchcode MCP.");
  }

  let text = null;

  // Normal MCP callTool() response
  if (Array.isArray(result.content)) {
    const textItem = result.content.find(
      (item) => item.type === "text" && item.text
    );

    if (textItem) {
      text = textItem.text;
    }
  }

  // Fallback: structuredContent.output
  if (!text && result.structuredContent?.output) {
    text = result.structuredContent.output;
  }

  // Fallback: direct output
  if (!text && typeof result.output === "string") {
    text = result.output;
  }

  if (!text) {
    return result;
  }

  // Swytchcode appends this log after the JSON response.
  const marker = "\n🔐 Running live";

  if (text.includes(marker)) {
    text = text.split(marker)[0];
  }

  text = text.trim();

  try {
    const parsed = JSON.parse(text);

    // Handle double-encoded JSON.
    if (typeof parsed === "string") {
      try {
        return JSON.parse(parsed);
      } catch {
        return parsed;
      }
    }

    return parsed;
  } catch (error) {
    console.error("\n⚠️ Could not parse MCP response:");
    console.error(text);

    throw new Error(
      `Invalid JSON returned by Swytchcode MCP: ${error.message}`
    );
  }
}

/**
 * Get an email header.
 */
function getHeader(message, name) {
  const header = message.payload?.headers?.find(
    (h) =>
      h.name?.toLowerCase() === name.toLowerCase()
  );

  return header?.value || "";
}

/**
 * Decode Gmail's base64url encoded body.
 */
function decodeBase64Url(data) {
  if (!data) return "";

  return Buffer.from(
    data
      .replace(/-/g, "+")
      .replace(/_/g, "/"),
    "base64"
  ).toString("utf8");
}

/**
 * Extract the email body from Gmail payload.
 */
function extractBody(payload) {
  if (!payload) return "";

  // Direct plain-text email
  if (
    payload.mimeType === "text/plain" &&
    payload.body?.data
  ) {
    return decodeBase64Url(
      payload.body.data
    );
  }

  // Multipart plain-text email
  for (const part of payload.parts || []) {
    if (
      part.mimeType === "text/plain" &&
      part.body?.data
    ) {
      return decodeBase64Url(
        part.body.data
      );
    }
  }

  // HTML fallback
  for (const part of payload.parts || []) {
    if (
      part.mimeType === "text/html" &&
      part.body?.data
    ) {
      return decodeBase64Url(
        part.body.data
      );
    }
  }

  return "";
}

/**
 * Find and retrieve the latest payment-failed support email.
 */
async function getLatestSupportEmail() {
  console.log(
    "🔎 Searching Gmail for payment failure..."
  );

  const listResult = await swyExec(
    "gmail.user.messages.get",
    {
      userId: "me",
      q: "subject:(Payment failed)",
    }
  );

  const list = parseMcpOutput(listResult);

  const message =
    list?.data?.messages?.[0];

  if (!message) {
    throw new Error(
      "No matching support email found."
    );
  }

  console.log(
    `📨 Found message: ${message.id}`
  );

  // Retrieve the complete email.
  const fullResult = await swyExec(
    "gmail.user.messages.get1",
    {
      userId: "me",
      id: message.id,
    }
  );

  const full = parseMcpOutput(
    fullResult
  );

  const data = full?.data || full;

  return {
    id: data.id,
    from: getHeader(data, "From"),
    to: getHeader(data, "To"),
    subject: getHeader(
      data,
      "Subject"
    ),
    body: extractBody(
      data.payload
    ),
  };
}

/**
 * Retrieve the SupportPilot Notion knowledge base.
 */
async function getKnowledgeBase() {
  console.log(
    "📚 Retrieving Notion knowledge base..."
  );

  if (!NOTION_PAGE_ID) {
    throw new Error(
      "NOTION_KB_PAGE_ID is missing from .env"
    );
  }

  const result = await swyExec(
    "notion.markdown.get",
    {
      page_id: NOTION_PAGE_ID,
      "Notion-Version": "2026-03-11",
    }
  );

  const parsed = parseMcpOutput(
    result
  );

  const data =
    parsed?.data || parsed;

  const knowledge =
    data?.markdown || "";

  if (!knowledge) {
    throw new Error(
      "Notion knowledge base returned no content."
    );
  }

  return knowledge;
}

/**
 * Main SupportPilot agent pipeline.
 */
async function runAgent() {
  console.log(
    "\n🚀 SupportPilot starting...\n"
  );

  // ----------------------------------------
  // 1. Read customer email
  // ----------------------------------------

  console.log(
    "📧 Reading customer email..."
  );

  const email =
    await getLatestSupportEmail();

  console.log(
    "\n📨 Customer Email"
  );

  console.log(
    "------------------------------"
  );

  console.log(
    `From: ${email.from}`
  );

  console.log(
    `To: ${email.to}`
  );

  console.log(
    `Subject: ${email.subject}`
  );

  console.log(
    `Body: ${email.body}`
  );

  console.log(
    "------------------------------\n"
  );

  // ----------------------------------------
  // 2. Analyze email with Gemini
  // ----------------------------------------

  console.log(
    "🧠 Gemini analyzing issue..."
  );

  const analysis =
    await analyzeSupportEmail(
      email
    );

  console.log(
    "\n🤖 AI Analysis"
  );

  console.log(
    "------------------------------"
  );

  console.log(
    JSON.stringify(
      analysis,
      null,
      2
    )
  );

  console.log(
    "------------------------------\n"
  );

  // ----------------------------------------
  // 3. Retrieve Notion knowledge base
  // ----------------------------------------

  const knowledge =
    await getKnowledgeBase();

  console.log(
    `✅ Knowledge base loaded (${knowledge.length} characters)\n`
  );

  // ----------------------------------------
  // 4. Generate customer reply
  // ----------------------------------------

  console.log(
    "🧠 Gemini generating customer reply..."
  );

  const reply =
    await generateReply(
      email,
      knowledge,
      analysis
    );

  console.log(
    "\n✉️ Generated Customer Reply"
  );

  console.log(
    "=============================="
  );

  console.log(reply);

  console.log(
    "==============================\n"
  );

  console.log(
    "✅ SupportPilot core pipeline completed."
  );

  return {
    email,
    analysis,
    knowledge,
    reply,
  };
}

module.exports = {
  runAgent,
};