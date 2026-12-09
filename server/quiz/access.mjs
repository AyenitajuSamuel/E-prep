export function normalizeChoice(value, maxLength = 80) {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().replace(/\s+/g, ' ').toLowerCase();
  if (normalized.length < 2 || normalized.length > maxLength) return null;
  if (!/^[\p{L}\p{N} .,'&/()-]+$/u.test(normalized)) return null;
  return normalized;
}

export function validPastSelection(body, currentYear = new Date().getFullYear()) {
  const examType = normalizeChoice(body?.examType, 40);
  const subject = normalizeChoice(body?.subject, 80);
  const upstreamExamType = typeof body?.examType === 'string' ? body.examType.trim() : '';
  const upstreamSubject = typeof body?.subject === 'string' ? body.subject.trim() : '';
  const year = Number(body?.year);
  if (!examType || !subject || !Number.isInteger(year) || year < 1 || year > currentYear + 1) return null;
  return { examType, subject, year, upstreamExamType, upstreamSubject };
}

export function canPracticeSubject(membership, selected, existingSubject) {
  return membership.paidActive || !existingSubject || existingSubject === selected.subject;
}
