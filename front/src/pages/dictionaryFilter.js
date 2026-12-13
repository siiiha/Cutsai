// AI작성: 표현과 뜻, 태그에 검색어와 유형 필터를 함께 적용한다.
export function filterDictionary(entries, query, type) {
  const normalized = query.trim().toLocaleLowerCase();
  return entries.flatMap((entry) => (entry.senses ?? []).map((sense) => ({
    ...sense,
    id: `${entry.id}-${sense.senseId}`,
    expression: entry.rootExpression ?? entry.expression,
    derivedForms: entry.derivedForms ?? [],
    meaning: sense.description ?? sense.coreMeaning ?? entry.meaning ?? "",
    tags: entry.tags ?? [],
  }))).filter((entry) => {
    const typeMatches = type === "전체" || entry.type === type;
    const searchable = [entry.expression, ...entry.derivedForms, entry.coreMeaning, entry.meaning, ...(entry.semanticPath ?? []), ...entry.tags].join(" ").toLocaleLowerCase();
    return typeMatches && (!normalized || searchable.includes(normalized));
  });
}

