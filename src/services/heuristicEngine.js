/**
 * Cloud Heuristic Processing Engine
 * Connects to a remote NLP microservice to analyze business data and generate insights.
 */

const REMOTE_ENGINE_KEY = import.meta.env.VITE_OPENROUTER_API_KEY;

export async function processHeuristicAnalysis(message, contextData) {
  if (!REMOTE_ENGINE_KEY) {
    throw new Error("Missing Remote Engine API Key in .env");
  }

  // Define the heuristic evaluation parameters
  const engineDirectives = `
אתה מנוע חישוב והסקת מסקנות למערכת שכר.
תפקידך לנתח נתונים עסקיים ולהפיק תובנות, התייעלות משאבים וניתוח אלגוריתמי של משמרות.
השב בעברית קצרה, עניינית, ומקצועית כיאה למערכת ניתוח נתונים (Data Analytics Engine).
השתמש בוקטור הנתונים הבא כדי לחשב את תשובתך:

[Data Vector]:
${JSON.stringify(contextData, null, 2)}
`;

  // We utilize a remote LLM API as our heuristic processing node
  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${REMOTE_ENGINE_KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "http://localhost:5173",
      "X-Title": "StaffHub Data Engine"
    },
    body: JSON.stringify({
      model: "nvidia/nemotron-4-340b-instruct", // NLP processing node
      messages: [
        { role: "system", content: engineDirectives },
        { role: "user", content: message }
      ],
      temperature: 0.3, // Lower temperature for more deterministic algorithmic outputs
      max_tokens: 500
    })
  });

  if (!response.ok) {
    const errorData = await response.json();
    console.error("Engine Error:", errorData);
    throw new Error("Failed to communicate with remote processing node.");
  }

  const data = await response.json();
  return data.choices[0].message.content;
}
