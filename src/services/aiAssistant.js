/**
 * OpenRouter AI Assistant Service
 * Connects to Nemotron to provide manager insights.
 */

const OPENROUTER_API_KEY = import.meta.env.VITE_OPENROUTER_API_KEY;

export async function askNemotron(message, contextData) {
  if (!OPENROUTER_API_KEY) {
    throw new Error("Missing OpenRouter API Key in .env");
  }

  const systemPrompt = `
אתה "מגן שכר AI" - יועץ עסקי וחשב שכר מומחה (מבוסס מודל Nemotron).
תפקידך לעזור למנהל העסק לקבל החלטות נכונות, לחסוך בהוצאות שכר ולהבין את נתוני העסק.
השב בעברית קצרה, עניינית, ומקצועית. 
השתמש בנתונים הבאים על מצב העסק כדי לענות על שאלות המנהל בצורה מדויקת:

נתוני עסק (Context):
${JSON.stringify(contextData, null, 2)}
`;

  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "http://localhost:5173", // Required by OpenRouter
      "X-Title": "Salary Protector Manager Dashboard" // Required by OpenRouter
    },
    body: JSON.stringify({
      model: "nvidia/nemotron-4-340b-instruct", // Using Nemotron as requested
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: message }
      ],
      temperature: 0.7,
      max_tokens: 500
    })
  });

  if (!response.ok) {
    const errorData = await response.json();
    console.error("OpenRouter Error:", errorData);
    throw new Error("Failed to communicate with Nemotron AI.");
  }

  const data = await response.json();
  return data.choices[0].message.content;
}
