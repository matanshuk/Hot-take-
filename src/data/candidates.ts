// Market research, 2026-11-30: dilemmas that split people in apps, viral videos, polls and advice threads.
// Our own wording (no question copied). The owner approves, edits or drops each one in the "questions to approve"
// screen; approved ones join the app for everyone. "src" says where the idea came from.
import type { Weights } from '@/data/banks'

export type Candidate = { id: string; cat: string; he: string; en: string; w: Weights; src: string }

export const CANDIDATES: Candidate[] = [
  // parenting splits from polls
  { id: 'zr01', cat: 'משפחה', he: 'מותר להעלות תמונות של הילדים שלך לאינסטגרם, גם לפני שהם מספיק גדולים להסכים.', en: "It's fine to post photos of your kids on Instagram before they're old enough to agree.", w: { freedom: 0.5, care: -0.3, order: -0.2 }, src: 'סקר YouGov: 41% בעד, 39% נגד' },
  { id: 'zr02', cat: 'משפחה', he: 'זה בסדר לנקב אוזניים לתינוקת.', en: "It's fine to pierce a baby girl's ears.", w: { order: 0.5, open: -0.3, freedom: -0.2 }, src: 'סקר YouGov: 45% נגד, 36% בעד' },
  { id: 'zr03', cat: 'משפחה', he: 'רצועה לילד קטן במקום הומה אדם היא רעיון חכם, לא השפלה.', en: 'A leash for a toddler in a crowded place is smart, not humiliating.', w: { order: 0.4, logic: 0.5, care: 0.2 }, src: 'סקר YouGov: 48% בעד, 34% נגד' },
  { id: 'zr04', cat: 'משפחה', he: 'בני זוג צריכים לאהוב אחד את השני יותר משהם אוהבים את הילדים.', en: 'Partners should love each other more than they love their kids.', w: { logic: 0.4, order: -0.3, care: -0.4 }, src: 'ויכוח ויראלי בטיקטוק (Scary Mommy)' },
  { id: 'zr05', cat: 'משפחה', he: 'ילד בכיתה ו׳ שעושה שיעורי בית עם בינה מלאכותית לא מרמה.', en: "A sixth grader doing homework with AI isn't cheating.", w: { open: 0.7, order: -0.5 }, src: 'סקרי YouGov על ילדים ו-AI' },
  { id: 'zr06', cat: 'משפחה', he: 'ילד בן 10 יכול ללכת לבד לבית הספר.', en: 'A 10-year-old can walk to school alone.', w: { freedom: 0.6, open: 0.3, order: -0.3 }, src: 'ויכוחי הורות ברשת ("free-range kids")' },
  { id: 'zr07', cat: 'משפחה', he: 'מותר לשים מצלמה נסתרת כדי לראות מה הבייביסיטר עושה עם הילדים.', en: "It's fine to use a hidden camera to see what the babysitter does with your kids.", w: { order: 0.4, care: 0.3, freedom: -0.5 }, src: 'שרשורי עצות להורים' },
  { id: 'zr08', cat: 'משפחה', he: 'אם הילד שלך מציק לילדים אחרים, זו בעיקר אשמה שלך כהורה.', en: "If your kid bullies other kids, it's mostly your fault as a parent.", w: { order: 0.4, care: 0.3, logic: -0.2 }, src: 'שרשורי עצות להורים' },
  { id: 'zr09', cat: 'משפחה', he: 'מי שסוחבת את ההיריון מחליטה בסוף על שם התינוק.', en: 'Whoever carries the pregnancy gets the final say on the baby’s name.', w: { care: 0.3, order: -0.2, logic: -0.2 }, src: 'ויכוחים ב-Reddit (AITA)' },
  { id: 'zr10', cat: 'משפחה', he: 'עדיף שהילדים שלך יהיו מאושרים ובינוניים מאשר מצליחים ולחוצים.', en: 'Better your kids be happy and average than successful and stressed.', w: { care: 0.5, open: 0.3, order: -0.4 }, src: 'פודקאסטים וסרטוני הורות' },
  { id: 'zr11', cat: 'משפחה', he: 'סבא וסבתא לא חייבים לעשות בייביסיטר על הנכדים.', en: "Grandparents don't owe anyone babysitting.", w: { freedom: 0.6, care: -0.3, order: -0.3 }, src: 'ויכוחים ב-Reddit (AITA)' },
  { id: 'zr12', cat: 'משפחה', he: 'זוג שמחליט על חתונה בלי ילדים בכלל, גם לא של המשפחה, בסדר גמור.', en: 'A couple can ban all kids from their wedding, even family kids.', w: { freedom: 0.6, care: -0.4 }, src: 'אחד הוויכוחים הקבועים ב-AITA' },
  { id: 'zr13', cat: 'משפחה', he: 'לשקר לילדים על פיית השיניים זה שקר תמים ובסדר.', en: 'Lying to kids about the tooth fairy is a harmless, fine lie.', w: { care: 0.4, logic: -0.5 }, src: 'ויכוחי הורות בטיקטוק' },
  // couples / dealbreakers
  { id: 'zr14', cat: 'זוגיות', he: 'אם בן הזוג רוצה להיפרד, צריך לתת לו ללכת בלי להילחם על הקשר.', en: 'If your partner wants to break up, let them go without fighting for it.', w: { logic: 0.5, freedom: 0.5, care: -0.3 }, src: 'שרשור "מה עובד אצלנו ודיל-ברייקר אצל אחרים" (Daily Dot)' },
  { id: 'zr15', cat: 'זוגיות', he: 'פער של 10 שנים בזוגיות זה בסדר גמור, כל עוד שניהם מעל 25.', en: 'A 10-year age gap is totally fine, as long as both are over 25.', w: { freedom: 0.6, open: 0.3, order: -0.4 }, src: 'שרשור דיל-ברייקרים בטיקטוק' },
  { id: 'zr16', cat: 'זוגיות', he: 'מותר לבקש מבן הזוג למחוק מהאינסטגרם תמונות עם האקס.', en: "It's fair to ask your partner to delete Instagram photos with their ex.", w: { order: 0.4, care: 0.3, freedom: -0.5 }, src: 'טרנד "רעיל או נורמלי" בטיקטוק' },
  { id: 'zr17', cat: 'זוגיות', he: 'זה בסדר להיפרד ממישהו רק כי הוא לא מסתדר עם החברים שלך.', en: "It's fine to break up with someone just because they don't get along with your friends.", w: { care: 0.2, order: 0.3 }, src: 'אפליקציות "Hot Takes" לזוגות' },
  { id: 'zr18', cat: 'פיקנטי', he: 'אם בן הזוג צופה בפורנו בלי לספר לך, זו בגידה קטנה.', en: "If your partner watches porn without telling you, it's a small betrayal.", w: { order: 0.6, care: 0.3, freedom: -0.6 }, src: 'שרשור דיל-ברייקרים בטיקטוק (Daily Dot)' },
  { id: 'zr19', cat: 'פיקנטי', he: 'אם בן הזוג עלה הרבה במשקל, מותר להגיד לו שזה משפיע על המשיכה שלך.', en: "If your partner gained a lot of weight, you may tell them it affects your attraction.", w: { logic: 0.6, care: -0.6 }, src: 'שאלות "rage bait" לזוגות בטיקטוק' },
  { id: 'zr20', cat: 'פיקנטי', he: 'בן הזוג צריך לדעת את הסיסמה לטלפון שלך.', en: 'Your partner should know your phone passcode.', w: { order: 0.4, care: 0.3, freedom: -0.6 }, src: 'טרנד "רעיל או נורמלי" בטיקטוק' },
  // work
  { id: 'zr21', cat: 'חברה', he: 'אחרי שעות העבודה מותר לא לענות לבוס בוואטסאפ עד הבוקר.', en: "After hours, you're allowed to ignore your boss's WhatsApp until morning.", w: { freedom: 0.6, order: -0.4 }, src: 'ויכוח "יוצאים ב-17:00 או ב-17:05" (TODAY)' },
  { id: 'zr22', cat: 'חברה', he: 'מי שיוצא מהעבודה בדיוק בחמש כל יום לא יתקדם, וזה הוגן.', en: "Someone who leaves work at exactly 5:00 every day won't get promoted, and that's fair.", w: { order: 0.5, logic: 0.3, freedom: -0.4 }, src: 'ויכוח "יוצאים ב-17:00 או ב-17:05" (TODAY)' },
  { id: 'zr23', cat: 'חברה', he: 'עמית לעבודה לקח קרדיט על הרעיון שלך. מותר לך לתקן אותו מול כל הצוות.', en: 'A coworker took credit for your idea. You may correct them in front of the whole team.', w: { logic: 0.4, order: -0.2, care: -0.3 }, src: 'פודקאסטים על עבודה ו-Reddit' },
  { id: 'zr24', cat: 'חברה', he: 'מותר לעזוב עבודה בלי הודעה מוקדמת, אם הבוס התנהג אליך רע.', en: "You may quit without notice if your boss treated you badly.", w: { freedom: 0.6, order: -0.6 }, src: 'ויכוחים ב-Reddit על עבודה' },
  { id: 'zr25', cat: 'חברה', he: 'צריך לאסור טלפונים בבתי ספר לגמרי, גם בהפסקות.', en: 'Phones should be completely banned in schools, breaks included.', w: { order: 0.7, freedom: -0.6 }, src: 'ויכוח ציבורי על טלפונים בבתי ספר' },
  { id: 'zr26', cat: 'חברה', he: 'מי שלא הצביע בבחירות לא יכול להתלונן על התוצאה.', en: "If you didn't vote, you can't complain about the result.", w: { order: 0.5, logic: 0.3 }, src: '"Subway Takes" ותוכניות דעות' },
  // money and etiquette
  { id: 'zr27', cat: 'כסף', he: 'מותר לבקש מהאורחים שכל אחד ישלם על עצמו בארוחת יום הולדת שאתה ארגנת.', en: "It's fine to ask guests to pay for themselves at a birthday dinner you organized.", w: { logic: 0.5, freedom: 0.3, care: -0.4 }, src: 'ויכוחים ב-Reddit (AITA)' },
  { id: 'zr28', cat: 'כסף', he: 'ההורים צריכים לממן חתונה לכל ילד באותו סכום, גם למי שמתחתן בגיל 40.', en: "Parents should fund every kid's wedding equally, even the one who marries at 40.", w: { order: 0.5, logic: 0.3 }, src: 'ויכוחים ב-Reddit על כסף במשפחה' },
  { id: 'zr29', cat: 'כסף', he: 'זה בסדר לוותר על חתונה של בן דוד כי זה יקר לך מדי.', en: "It's fine to skip a cousin's wedding because it's too expensive for you.", w: { logic: 0.5, freedom: 0.4, order: -0.4 }, src: 'שרשורי עצות על חתונות' },
  { id: 'zr30', cat: 'כסף', he: 'הצ׳ק לחתונה צריך לכסות לפחות את המנה שלך.', en: 'A wedding gift should at least cover the cost of your plate.', w: { order: 0.6, care: 0.3 }, src: 'ויכוח קבוע ברשתות בישראל' },
  { id: 'zr31', cat: 'כסף', he: 'מותר לסרב לחתום ערבות על הלוואה של אח שלך.', en: "It's fine to refuse to co-sign your brother's loan.", w: { logic: 0.6, care: -0.4 }, src: 'שרשורי כסף ב-Reddit' },
  { id: 'zr32', cat: 'קלילות', he: 'מותר להחזיר מתנה שקיבלת ולקחת את הכסף, גם אם מי שנתן עלול לגלות.', en: "It's fine to return a gift for cash, even if the giver might find out.", w: { logic: 0.6, care: -0.4 }, src: 'אפליקציות "Unpopular Opinions"' },
  { id: 'zr33', cat: 'קלילות', he: 'זה בסדר לשמור תור בסופר להורים לפני שהם סיימו לקנות.', en: "It's fine to hold a supermarket line for your parents before they're done shopping.", w: { freedom: 0.4, order: -0.5 }, src: 'ויכוח צופים (TODAY)' },
  { id: 'zr34', cat: 'קלילות', he: 'מי שמגיע לארוחת שישי בידיים ריקות לא מנומס.', en: 'Showing up to a family dinner empty-handed is rude.', w: { order: 0.6, care: 0.2 }, src: 'ויכוחי נימוסים ברשת' },
  { id: 'zr35', cat: 'קלילות', he: 'זה בסדר לבקש מאורחים לחלוץ נעליים בכניסה.', en: "It's fine to ask guests to take off their shoes at the door.", w: { order: 0.5, freedom: -0.2 }, src: 'ויכוחי נימוסים ברשת' },
  // friendship
  { id: 'zr36', cat: 'חברות', he: 'מותר להשתמש בבינה מלאכותית כדי לכתוב ברכה לחתונה של חבר טוב.', en: "It's fine to use AI to write your speech for a close friend's wedding.", w: { logic: 0.5, open: 0.4, care: -0.4 }, src: 'ויכוחים על נימוסי AI' },
  { id: 'zr37', cat: 'חברות', he: 'אם חבר קרוב שכח את יום ההולדת שלך, מותר להיעלב באמת.', en: "If a close friend forgets your birthday, it's fair to be truly hurt.", w: { care: 0.6, logic: -0.4 }, src: 'שאלות "Hot Takes" על חברות' },
  // harder, deeper
  { id: 'zr38', cat: 'פילוסופיה', he: 'מי שמצליח בחיים חייב את זה בעיקר להורים שלו.', en: 'People who succeed owe it mostly to their parents.', w: { care: 0.3, logic: -0.2, freedom: -0.4 }, src: 'ויכוחי "מזל או מאמץ" בפודקאסטים' },
  { id: 'zr39', cat: 'פילוסופיה', he: 'מי שאף פעם לא סולח להורים שלו נשאר תקוע.', en: 'Someone who never forgives their parents stays stuck.', w: { care: 0.5, logic: -0.3 }, src: 'סרטוני פסיכולוגיה ברשת' },
  { id: 'zr40', cat: 'מוסר', he: 'מותר לקנות מוצר זול שאתה יודע שיוצר בתנאי עבדות.', en: "It's fine to buy a cheap product you know was made in sweatshop conditions.", w: { logic: 0.4, care: -0.6 }, src: 'ויכוחי צרכנות ברשת' },
]
