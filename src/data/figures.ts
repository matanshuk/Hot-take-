// Famous people to argue with. Every stance must rest on a quote with a source; a dilemma with no clear
// quote is left out instead of guessed. v = where they'd mark the dilemma: 0 don't agree at all .. 100 fully agree.
// Quotes are from public-domain translations or short quotations; Hebrew versions are our translation.
// DRAFT: every quote and source still needs a human check before launch.

export type Stance = { key: string; v: number; quote: { he: string; en: string }; source: string }
export type Figure = {
  id: string
  name: { he: string; en: string }
  years: string
  tagline: { he: string; en: string }
  color: string
  /** May be drawn (long dead, no estate). Others get initials only. */
  drawable: boolean
  stances: Stance[]
}

export const FIGURES: Figure[] = [
  {
    id: 'nietzsche',
    name: { he: 'ניטשה', en: 'Nietzsche' },
    years: '1844–1900',
    tagline: { he: 'שובר אלילים. תחיה בסכנה.', en: 'Smashes idols. Live dangerously.' },
    color: '#AF52DE',
    drawable: true,
    stances: [
      { key: 'b160', v: 90, quote: { en: 'There are no moral phenomena at all, but only a moral interpretation of phenomena.', he: 'אין תופעות מוסריות כלל, יש רק פרשנות מוסרית של תופעות.' }, source: 'Beyond Good and Evil §108 (1886)' },
      { key: 'b41', v: 5, quote: { en: 'The secret for harvesting from existence the greatest fruitfulness and greatest enjoyment is: to live dangerously!', he: 'הסוד לקצור מהקיום את הפוריות וההנאה הגדולות ביותר הוא: לחיות בסכנה!' }, source: 'The Gay Science §283 (1882)' },
      { key: 'b159', v: 90, quote: { en: "'We have invented happiness,' say the last men, and they blink.", he: "'המצאנו את האושר', אומרים האנשים האחרונים, וממצמצים." }, source: 'Thus Spoke Zarathustra, Prologue §5 (1883)' },
      { key: 'b181', v: 80, quote: { en: 'I give no alms. I am not poor enough for that.', he: 'אינני נותן נדבות. אינני עני מספיק בשביל זה.' }, source: 'Thus Spoke Zarathustra, Prologue §2 (1883)' },
      { key: 'b158', v: 25, quote: { en: "To be unable to take one's enemies, one's accidents, even one's misdeeds seriously for very long: that is the sign of strong, full natures.", he: 'לא להצליח לקחת ברצינות לאורך זמן את האויבים, את התקלות ואפילו את המעשים הרעים: זה הסימן לטבע חזק ומלא.' }, source: 'On the Genealogy of Morals I §10 (1887)' },
      { key: 'b175', v: 85, quote: { en: 'My formula for greatness in a human being is amor fati: that one wants nothing to be different, not forward, not backward, not in all eternity.', he: 'הנוסחה שלי לגדולה באדם היא אהבת הגורל: לא לרצות ששום דבר יהיה אחרת, לא קדימה, לא אחורה, לא לנצח.' }, source: 'Ecce Homo, "Why I Am So Clever" §10 (1888)' },
      { key: 'b39', v: 90, quote: { en: 'Die at the right time: thus teaches Zarathustra.', he: 'מות בזמן הנכון: כך מלמד זרתוסטרא.' }, source: 'Thus Spoke Zarathustra, "On Free Death" (1883)' },
    ],
  },
  {
    id: 'socrates',
    name: { he: 'סוקרטס', en: 'Socrates' },
    years: '469–399 BC',
    tagline: { he: 'שואל שאלות עד שמשהו נשבר.', en: 'Asks questions until something breaks.' },
    color: '#30B0C7',
    drawable: true,
    stances: [
      { key: 'b162', v: 95, quote: { en: 'The unexamined life is not worth living.', he: 'חיים שאין בהם בדיקה אינם ראויים לחיות.' }, source: 'Plato, Apology 38a' },
      { key: 'b172', v: 5, quote: { en: 'I would rather suffer wrong than do wrong.', he: 'אני מעדיף לסבול עוול מאשר לעשות עוול.' }, source: 'Plato, Gorgias 469c' },
      { key: 'b59', v: 25, quote: { en: 'You must either persuade your city or do whatever it commands.', he: 'עליך לשכנע את עירך, או לעשות כל מה שהיא מצווה.' }, source: 'Plato, Crito 51b' },
      { key: 'b41', v: 10, quote: { en: 'Not life, but a good life, is to be chiefly valued.', he: 'לא החיים עצמם, אלא חיים טובים, הם מה שצריך להעריך מכל.' }, source: 'Plato, Crito 48b' },
      { key: 'b159', v: 85, quote: { en: 'I am that gadfly which God has attached to the state.', he: 'אני הזבוב העוקץ שהאל הצמיד למדינה.' }, source: 'Plato, Apology 30e' },
      { key: 'b107', v: 95, quote: { en: 'I am one of those who are very willing to be refuted if I say anything which is not true.', he: 'אני מאלה ששמחים מאוד שיפריכו אותם, אם אמרו משהו לא נכון.' }, source: 'Plato, Gorgias 458a' },
      { key: 'b53', v: 70, quote: { en: 'Human beings living in an underground den... they see only their own shadows, or the shadows of one another.', he: 'בני אדם שחיים במערה תת־קרקעית... רואים רק את הצללים של עצמם ושל זה את זה.' }, source: 'Plato, Republic VII 514a (the cave)' },
    ],
  },
  {
    id: 'kant',
    name: { he: 'קאנט', en: 'Kant' },
    years: '1724–1804',
    tagline: { he: 'חוקים מוסריים, בלי יוצא מן הכלל.', en: 'Moral rules. No exceptions.' },
    color: '#007AFF',
    drawable: true,
    stances: [
      { key: 'b157', v: 0, quote: { en: 'To be truthful in all declarations is a sacred and unconditionally commanding law of reason.', he: 'לומר אמת בכל הצהרה הוא חוק קדוש ומחייב ללא תנאי של התבונה.' }, source: 'On a Supposed Right to Lie from Philanthropy (1797)' },
      { key: 'b56', v: 100, quote: { en: 'Even if a civil society were to dissolve itself, the last murderer remaining in prison would first have to be executed.', he: 'גם אם חברה הייתה מתפרקת, היה צריך קודם להוציא להורג את הרוצח האחרון שנשאר בכלא.' }, source: 'The Metaphysics of Morals (1797)' },
      { key: 'b39', v: 5, quote: { en: "To annihilate the subject of morality in one's own person is to root out the existence of morality itself from the world.", he: 'להשמיד את נושא המוסר באדם עצמו, פירושו לעקור את המוסר עצמו מהעולם.' }, source: 'The Metaphysics of Morals, Doctrine of Virtue §6 (1797)' },
      { key: 'b22', v: 0, quote: { en: 'So act that you use humanity, in your own person or in any other, always as an end, never merely as a means.', he: 'פעל כך שתתייחס לאנושות, בך ובכל אדם אחר, תמיד כמטרה ולעולם לא רק כאמצעי.' }, source: 'Groundwork of the Metaphysics of Morals (1785)' },
      { key: 'b43', v: 70, quote: { en: 'Vivisectionists, who use living animals for their experiments, certainly act cruelly, although their aim is praiseworthy.', he: 'מי שעורכים ניסויים בבעלי חיים חיים נוהגים באכזריות, אף שמטרתם ראויה לשבח.' }, source: 'Lectures on Ethics (1780s)' },
      { key: 'b160', v: 0, quote: { en: 'Two things fill the mind with ever new and increasing admiration and awe: the starry heavens above me and the moral law within me.', he: 'שני דברים ממלאים את הנפש בהערצה וביראה הולכות וגדלות: השמיים זרועי הכוכבים מעליי, והחוק המוסרי שבתוכי.' }, source: 'Critique of Practical Reason (1788)' },
      { key: 'b155', v: 85, quote: { en: 'A good will is good not because of what it effects or accomplishes, but only because of its volition.', he: 'רצון טוב הוא טוב לא בגלל מה שהוא משיג, אלא רק בגלל הרצון עצמו.' }, source: 'Groundwork of the Metaphysics of Morals (1785)' },
    ],
  },
  {
    id: 'machiavelli',
    name: { he: 'מקיאוולי', en: 'Machiavelli' },
    years: '1469–1527',
    tagline: { he: 'מה שעובד חשוב יותר ממה שיפה.', en: 'What works beats what looks nice.' },
    color: '#FF3B30',
    drawable: true,
    stances: [
      { key: 'b24', v: 85, quote: { en: 'A prudent lord cannot, nor should he, observe faith when such observance turns against him.', he: 'שליט נבון אינו יכול, ואינו צריך, לשמור אמונים כשהדבר פועל נגדו.' }, source: 'The Prince, ch. 18 (1532)' },
      { key: 'b58', v: 50, quote: { en: 'Fortune is arbiter of half of our actions, but she still leaves the other half, or close to it, for us to govern.', he: 'המזל שולט בחצי ממעשינו, אבל משאיר לנו לשלוט בחצי השני, או קרוב לזה.' }, source: 'The Prince, ch. 25 (1532)' },
      { key: 'b37', v: 85, quote: { en: 'Cruelties are well used (if it is permissible to speak well of evil) that are done at a stroke, out of the necessity to secure oneself.', he: 'אכזריות מנוצלת היטב (אם מותר לדבר טוב על רע) כשהיא נעשית במכה אחת, מתוך צורך להגן על עצמך.' }, source: 'The Prince, ch. 8 (1532)' },
      { key: 'b117', v: 85, quote: { en: 'The ferocity of this spectacle left the people at once satisfied and stupefied.', he: 'האכזריות של המחזה השאירה את העם מסופק ומבועת בבת אחת.' }, source: 'The Prince, ch. 7 (1532)' },
      { key: 'b107', v: 90, quote: { en: 'There is no other way to guard oneself from flatterers unless men understand that they do not offend you in telling you the truth.', he: 'אין דרך אחרת להישמר מחנפנים, אלא שאנשים יבינו שהם לא פוגעים בך כשהם אומרים לך את האמת.' }, source: 'The Prince, ch. 23 (1532)' },
      { key: 'b114', v: 85, quote: { en: 'He should appear to be all mercy, all faith, all honesty, all humanity, all religion.', he: 'עליו להיראות כולו רחמים, כולו נאמנות, כולו יושר, כולו אנושיות, כולו דת.' }, source: 'The Prince, ch. 18 (1532)' },
      { key: 'b30', v: 10, quote: { en: 'A prudent prince must not care about the name of miser.', he: 'שליט נבון לא צריך להתרגש מכך שיקראו לו קמצן.' }, source: 'The Prince, ch. 16 (1532)' },
    ],
  },
  {
    id: 'austen',
    name: { he: "ג'יין אוסטן", en: 'Jane Austen' },
    years: '1775–1817',
    tagline: { he: 'אהבה, כסף ומה יגידו השכנים.', en: 'Love, money and what the neighbours will say.' },
    color: '#FF2D55',
    drawable: true,
    stances: [
      { key: 'b5', v: 15, quote: { en: 'Anything is to be preferred or endured rather than marrying without affection.', he: 'עדיף להעדיף או לסבול כל דבר, מאשר להתחתן בלי חיבה.' }, source: 'Letter to Fanny Knight, 18 Nov 1814' },
      { key: 'b123', v: 25, quote: { en: 'Nothing can be compared to the misery of being bound without love.', he: 'אין דבר שמשתווה לסבל של להיות קשור בלי אהבה.' }, source: 'Letter to Fanny Knight, 30 Nov 1814' },
      { key: 'b128', v: 80, quote: { en: 'She had been forced into prudence in her youth, she learned romance as she grew older.', he: 'בצעירותה הכריחו אותה להיות זהירה, ורק כשהתבגרה למדה רומנטיקה.' }, source: 'Persuasion, ch. 4 (1817)' },
      { key: 'b107', v: 90, quote: { en: 'I will tell you truths while I can.', he: 'אגיד לך אמיתות כל עוד אני יכול.' }, source: 'Emma, vol. 3 ch. 7 (1815), Mr. Knightley' },
      { key: 'b45', v: 25, quote: { en: 'Men have had every advantage of us in telling their own story. Education has been theirs in so much higher a degree; the pen has been in their hands.', he: 'לגברים היה כל יתרון עלינו בסיפור הסיפור שלהם. ההשכלה הייתה שלהם במידה גבוהה בהרבה, והעט היה בידיהם.' }, source: 'Persuasion, ch. 23 (1817), Anne Elliot' },
      { key: 'b134', v: 80, quote: { en: 'Lydia was a stout, well-grown girl of fifteen... a favourite with her mother.', he: 'לידיה הייתה נערה חסונה בת חמש־עשרה... האהובה על אמה.' }, source: 'Pride and Prejudice, ch. 9 (1813)' },
    ],
  },
  {
    id: 'hitchens',
    name: { he: 'כריסטופר היצ׳נס', en: 'Christopher Hitchens' },
    years: '1949–2011',
    tagline: { he: 'התווכח עם כולם, בעיקר עם הדת.', en: 'Argued with everyone, religion most of all.' },
    color: '#FF9500',
    drawable: false,
    stances: [
      { key: 'b37', v: 5, quote: { en: 'If waterboarding does not constitute torture, then there is no such thing as torture.', he: 'אם הטבעה מדומה איננה עינוי, אז אין בכלל דבר כזה עינוי.' }, source: '"Believe Me, It\'s Torture", Vanity Fair, Aug 2008' },
      { key: 'b85', v: 100, quote: { en: 'God Is Not Great: How Religion Poisons Everything.', he: 'אלוהים אינו גדול: איך הדת מרעילה הכול.' }, source: 'Book title, 2007' },
      { key: 'b162', v: 90, quote: { en: 'Beware the irrational, however seductive.', he: 'היזהר מהלא־רציונלי, מפתה ככל שיהיה.' }, source: 'Letters to a Young Contrarian (2001)' },
      { key: 'b56', v: 5, quote: { en: 'This leaves the United States of America as the only nation in what one might call the West...', he: 'וכך נשארת ארצות הברית האומה היחידה במה שאפשר לקרוא לו המערב...' }, source: "On capital punishment, Lapham's Quarterly (2011)" },
      { key: 'b158', v: 75, quote: { en: 'The whole apparatus of absolution and forgiveness strikes me as positively immoral.', he: 'כל המנגנון של מחילה וסליחה נראה לי ממש לא מוסרי.' }, source: 'Letters to a Young Contrarian (2001)' },
    ],
  },
]
