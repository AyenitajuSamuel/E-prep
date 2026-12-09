export function cleanQuizCatalog(value) {
  if (!Array.isArray(value)) throw new Error('Past questions catalog is invalid');

  return value.flatMap((item) => {
    const examType = typeof item?.examType === 'string' ? item.examType.trim() : '';
    const subject = typeof item?.subject === 'string' ? item.subject.trim() : '';
    if (!examType || !subject) return [];

    const years = Array.isArray(item.years)
      ? item.years.map(Number).filter((year) => Number.isInteger(year) && year > 0)
      : [];
    return [{ examType, subject, years }];
  });
}
