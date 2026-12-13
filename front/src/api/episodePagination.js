// AI작성: 첫 페이지 재사용과 페이지 수 갱신 방식을 선택해 전체 회차를 순서대로 모은다.
export async function getAllEpisodes(getEpisodes, { firstPage, refreshTotalPages = true } = {}) {
  let page = 1;
  let totalPages = 1;
  const items = [];
  do {
    const data = page === 1 && firstPage ? firstPage : (await getEpisodes({ page, size: 100 })).data.data;
    items.push(...data.items);
    if (page === 1 || refreshTotalPages) totalPages = data.totalPages;
    page += 1;
  } while (page <= totalPages);
  return items;
}
