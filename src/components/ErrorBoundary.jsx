// מייבאים את ריאקט כדי ליצור קומפוננטת מחלקה (Class Component) שתתפוס שגיאות ריצה
import React from 'react';

// קומפוננטת ErrorBoundary שמגינה על האפליקציה מקריסה לבנה ומציגה הודעת שגיאה ברורה
export class ErrorBoundary extends React.Component {
  // בנאי הקומפוננטה שמאתחל את הסטייט ההתחלתי כמצב תקין ללא שגיאות
  constructor(props) {
    // מעבירים את הפרופס למחלקת הבסיס של React.Component
    super(props);
    // שומרים בסטייט האם קרתה שגיאה ואת פרטי השגיאה והעץ שלה
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  // פונקציה סטטית של ריאקט שרצה אוטומטית כשקומפוננטה פנימית זורקת שגיאה
  static getDerivedStateFromError(error) {
    // מעדכנים את הסטייט כדי שברינדור הבא יוצג מסך השגיאה במקום האפליקציה שקרסה
    return { hasError: true, error };
  }

  // פונקציית מחזור חיים שמאפשרת לתעד את השגיאה ולשמור מידע נוסף עליה
  componentDidCatch(error, errorInfo) {
    // מדפיסים את פרטי השגיאה לקונסול כדי שנוכל לדבג בקלות
    console.error("ErrorBoundary caught an error", error, errorInfo);
    // שומרים את פירוט הקומפוננטות בסטייט כדי להציג אותו למשתמש או למפתח
    this.setState({ errorInfo });
  }

  // פונקציית הרינדור שקובעת מה יוצג על המסך
  render() {
    // בודקים האם נתפסה שגיאה באחת הקומפוננטות שבתוך ה-ErrorBoundary
    if (this.state.hasError) {
      // מכינים טקסט קריא של הודעת השגיאה אם היא קיימת
      const errorText = this.state.error ? this.state.error.toString() : '';
      // מכינים את מסלול הקומפוננטות שגרמו לשגיאה אם הוא קיים
      const stackText = this.state.errorInfo ? this.state.errorInfo.componentStack : '';

      // מחזירים מסך שגיאה אדום וברור במקום מסך ריק
      return (
        <div style={{ padding: '2rem', background: '#fee2e2', color: '#ef4444', minHeight: '100vh', fontFamily: 'sans-serif' }}>
          {/* כותרת ראשית שמודיעה שמשהו השתבש */}
          <h2>משהו השתבש בקוד (React Crash)</h2>
          {/* אזור מתקפל שמציג את פרטי השגיאה המלאים */}
          <details style={{ whiteSpace: 'pre-wrap' }}>
            {errorText}
            <br />
            {stackText}
          </details>
        </div>
      );
    }

    // אם הכל תקין ואין שגיאה, מציגים כרגיל את הקומפוננטות שבתוך העטיפה
    return this.props.children;
  }
}
