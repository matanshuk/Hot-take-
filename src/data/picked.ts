// MATAN's own picks (e.g. 30-40 chosen from research/400-discussion-questions.md).
// They join the app for every group, in both languages, like an approved question.
//
// How to add one: copy a line, give it a new id (p01, p02...), write the Hebrew and English text and a topic.
//   cat: one of the app's topics, e.g. 'זוגיות', 'משפחה', 'כסף', 'חברות', 'מוסר', 'חברה', 'פיקנטי'
//   start: 1-10 puts it in the fixed opening questions a first-time visitor sees, in that order
//   est (optional): the % you expect to agree, shown as an estimate until 50 real answers come in
//   w (optional): which personality traits it leans on, e.g. { freedom: 0.5, care: -0.3 }
//     (open, skeptic, order, care, logic, freedom). Leave it out if unsure: the question still works in debates.
// A question with no English text is shown only in Hebrew, and the other way round.
import type { Weights } from '@/data/banks'

export type Picked = { id: string; cat: string; he: string; en: string; start?: number; w?: Weights; est?: number }

export const PICKED: Picked[] = [
  // { id: 'p01', cat: 'זוגיות', he: '...', en: '...', start: 1 },
]

/**
 * The opening questions while PICKED has no start marks: built-in dilemmas that split people,
 * need no context and aren't political. A first-time visitor gets these first, in this order.
 */
export const DEFAULT_STARTERS = ['b133', 'b123', 'b4', 'b111', 'b149', 'b72', 'b141', 'b181', 'b136', 'b58']

/**
 * Until a question has 50 real answers, "you vs everyone" shows this estimate instead: the share (0-100) we
 * expect to agree, from polls and our own guess. No answer count is shown while it's an estimate (MATAN asked
 * not to label it). Over 50 real answers, real numbers take over. A picked question can carry its own (add est: 40 to its line in PICKED).
 */
export const REAL_AFTER = 50
export const EST_AGREE: Record<string, number> = {
  b11: 45, b121: 60, b123: 45, b72: 40, b21: 25, b136: 50, b41: 40, b37: 60, b30: 35, b160: 35, b26: 50, b163: 30,
  b181: 45, b4: 70, b141: 15, b149: 60, b133: 40, b33: 30, b45: 65, b58: 35, b20: 25, b170: 35, b111: 45, b157: 75,
}
