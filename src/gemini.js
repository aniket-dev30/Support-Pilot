const { GoogleGenAI } = require("@google/genai");

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

async function analyzeSupportEmail(email) {
  const prompt = `
You are SupportPilot, an AI customer support agent.

Analyze this customer support email.

Return ONLY valid JSON in this format:
{
  "category": "one of: payment, refund, password, account, subscription, other",
  "severity": "low | medium | high",
  "needsJira": true or false,
  "customerIssue": "short description of the problem"
}

Customer email:
From: ${email.from}
Subject: ${email.subject}
Body:
${email.body}
`;

  const response = await ai.models.generateContent({
    model: "gemini-3.6-flash",
    contents: prompt,
  });

  return JSON.parse(response.text);
}

async function generateReply(email, knowledge, analysis) {
  const prompt = `
You are SupportPilot, an AI customer support agent.

Write a professional customer support reply.

Use ONLY the provided knowledge base when making policy-related claims.

Customer:
${email.from}

Subject:
${email.subject}

Issue:
${email.body}

AI Analysis:
${JSON.stringify(analysis)}

Knowledge Base:
${knowledge}

Return ONLY the email body. Do not include a subject line.
`;

  const response = await ai.models.generateContent({
    model: "gemini-3.6-flash",
    contents: prompt,
  });

  return response.text.trim();
}

module.exports = {
  analyzeSupportEmail,
  generateReply,
};