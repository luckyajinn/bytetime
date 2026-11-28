// Achievement list and email lookup. Every email in the inbox is either a story mail
// from data.js or an achievement mail, stored with the id "ach:<achievement id>".
import { MAILS } from './data.js';
import { ACHIEVEMENTS, ACHIEVEMENT_CATEGORIES } from './achievements-data.js';

export { ACHIEVEMENTS, ACHIEVEMENT_CATEGORIES };

const byId = new Map(ACHIEVEMENTS.map((a) => [a.id, a]));

export function achievementById(id) {
  return byId.get(id);
}

export const ACH_MAIL_PREFIX = 'ach:';

export function isAchievementMail(id) {
  return id.startsWith(ACH_MAIL_PREFIX);
}

// Returns { from, subject, body } for any mail id, or null if unknown.
export function mailDef(id) {
  if (isAchievementMail(id)) {
    const a = byId.get(id.slice(ACH_MAIL_PREFIX.length));
    if (!a) return null;
    return { from: a.mail.from, subject: a.mail.subject, body: a.mail.body, achievement: a };
  }
  return MAILS.find((m) => m.id === id) || null;
}
