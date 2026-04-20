import { GoogleGenAI } from "@google/genai";
import Groq from "groq-sdk";

// =======================
// SAFE INITIALIZATION
// =======================

// Gemini
let ai = null;
if (process.env.GEMINI_API_KEY) {
  ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
  });
  console.log("✅ Gemini initialized");
} else {
  console.warn("⚠️ GEMINI_API_KEY missing");
}

// Groq (optional)
let groq = null;
if (process.env.GROQ_API_KEY) {
  groq = new Groq({
    apiKey: process.env.GROQ_API_KEY,
  });
  console.log("✅ Groq initialized");
} else {
  console.warn("⚠️ GROQ_API_KEY not set (fallback disabled)");
}

// =======================
// MAIN FUNCTION
// =======================

export async function generateAIContent(text, contentType, wordLimit = null) {
  let prompt = "";

  switch (contentType) {
    case "summary":
      prompt = `
Analyze the following PDF content and provide a structured summary.

OVERVIEW:
(3-4 sentences)

KEY HIGHLIGHTS:
• Point 1
• Point 2
• Point 3
• Point 4

KEY INSIGHTS:
• Insight 1
• Insight 2
• Insight 3

MAIN TAKEAWAYS:
• Takeaway 1
• Takeaway 2
• Takeaway 3

Content:
${text}

Word limit: approximately ${wordLimit || 300} words.
`;
      break;

    case "mindmap":
      prompt = `
Generate a valid JSON object mind map.

Return ONLY valid JSON:
{
  "nodes": [],
  "edges": []
}

Text:
${text}
`;
      break;

    case "flashcards":
      prompt = `
Generate 10 flashcards.

Return ONLY valid JSON:
[
  {"term": "", "definition": ""}
]

Text:
${text}
`;
      break;

    case "questions":
      prompt = `
Generate 3 MCQs.

Return ONLY valid JSON:
[
  {
    "question": "",
    "options": [],
    "answer": ""
  }
]

Text:
${text}
`;
      break;

    case "answer":
      prompt = text;
      break;

    default:
      throw new Error(`Unsupported content type: ${contentType}`);
  }

  try {
    // 🔥 PRIMARY: Gemini
    if (!ai) throw new Error("Gemini not configured");

    const result = await ai.models.generateContent({
      model: "gemini-2.0-flash",
      contents: prompt,
    });

    const textResponse = result.text;

    if (["mindmap", "flashcards", "questions"].includes(contentType)) {
      return JSON.parse(textResponse);
    }

    return textResponse;

  } catch (error) {
    console.warn("⚠️ Gemini failed:", error.message);

    // 🔁 FALLBACK: Groq
    if (!groq) {
      throw new Error("No AI service available (Gemini + Groq missing)");
    }

    try {
      const completion = await groq.chat.completions.create({
        model: "llama-3.1-8b-instant",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.7,
      });

      const fallbackText =
        completion.choices[0]?.message?.content || "";

      if (["mindmap", "flashcards", "questions"].includes(contentType)) {
        const jsonMatch = fallbackText.match(/\{[\s\S]*\}|\[[\s\S]*\]/);

        if (!jsonMatch) {
          throw new Error("No valid JSON found");
        }

        return JSON.parse(jsonMatch[0]);
      }

      return fallbackText;

    } catch (fallbackError) {
      console.error("❌ Groq failed:", fallbackError.message);
      throw new Error("Both Gemini and Groq failed");
    }
  }
}