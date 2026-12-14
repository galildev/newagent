// מנוע ניתוח והסקת מסקנות בענן המתחבר לשירות OpenRouter ומפיק תובנות עסקיות בעברית

// שולפים את מפתח ה-API של OpenRouter ממשתני הסביבה של Vite
const REMOTE_ENGINE_KEY = import.meta.env.VITE_OPENROUTER_API_KEY;

// פונקציה ששולחת שאלה ונתוני הקשר עסקיים למודל השפה ומחזירה תשובה מנותחת
export async function processHeuristicAnalysis(message, contextData) {
  // מוודאים שמפתח ה-API הוגדר בקובץ הסביבה לפני ששולחים בקשה
  if (!REMOTE_ENGINE_KEY) {
    throw new Error("Missing Remote Engine API Key in .env");
  }

  // הופכים את אובייקט הנתונים העסקיים לטקסט JSON מסודר וקריא
  const formattedContext = JSON.stringify(contextData, null, 2);

  // בונים את הוראות המערכת שמנחות את המודל איך לענות ועל בסיס אילו נתונים
  const engineDirectives = `
אתה מנוע חישוב והסקת מסקנות למערכת שכר.
תפקידך לנתח נתונים עסקיים ולהפיק תובנות, התייעלות משאבים וניתוח אלגוריתמי של משמרות.
השב בעברית קצרה, עניינית, ומקצועית כיאה למערכת ניתוח נתונים (Data Analytics Engine).
השתמש בוקטור הנתונים הבא כדי לחשב את תשובתך:

[Data Vector]:
${formattedContext}
`;

  // מכינים את גוף הבקשה שיישלח אל ה-API של OpenRouter
  const requestBody = {
    // שם המודל שמבצע את ניתוח השפה והנתונים
    model: "nvidia/nemotron-4-340b-instruct",
    // רשימת ההודעות: הוראות מערכת ושאלת המשתמש
    messages: [
      { role: "system", content: engineDirectives },
      { role: "user", content: message }
    ],
    // טמפרטורה נמוכה כדי לקבל תשובות עקביות ומדויקות יותר
    temperature: 0.3,
    // הגבלת אורך התשובה למקסימום 500 טוקנים
    max_tokens: 500
  };

  // שולחים בקשת POST אל שרת OpenRouter
  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    // שיטת השליחה היא POST
    method: "POST",
    // כותרות הבקשה כולל מפתח ההרשאה וסוג התוכן
    headers: {
      "Authorization": `Bearer ${REMOTE_ENGINE_KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "http://localhost:5173",
      "X-Title": "StaffHub Data Engine"
    },
    // הופכים את גוף הבקשה למחרוזת JSON
    body: JSON.stringify(requestBody)
  });

  // בודקים אם השרת החזיר שגיאה (סטטוס שאינו תקין)
  if (!response.ok) {
    // קוראים את פרטי השגיאה שהחזיר השרת
    const errorData = await response.json();
    // מדפיסים את השגיאה לקונסול לצורך בדיקה
    console.error("Engine Error:", errorData);
    // זורקים שגיאה ברורה למי שקרא לפונקציה
    throw new Error("Failed to communicate with remote processing node.");
  }

  // מפענחים את תשובת ה-JSON שהגיעה מהשרת
  const data = await response.json();
  // שולפים ומחזירים את טקסט התשובה של המודל מתוך האפשרות הראשונה
  return data.choices[0].message.content;
}
