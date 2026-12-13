// AI작성: 전체 회차와 단건 검색에서 같은 페이지 크기를 사용한다.
export const EPISODE_FETCH_PAGE_SIZE = 100;

// AI작성: 첫 페이지 재사용과 페이지 수 갱신 방식을 선택해 전체 회차를 순서대로 모은다.
export async function getAllEpisodes(getEpisodes, { firstPage, refreshTotalPages = true } = {}) {
  let page = 1;
  let totalPages = 1;
  const items = [];
  do {
    const data = page === 1 && firstPage ? firstPage : (await getEpisodes({ page, size: EPISODE_FETCH_PAGE_SIZE })).data.data;
    items.push(...data.items);
    if (page === 1 || refreshTotalPages) totalPages = data.totalPages;
    page += 1;
  } while (page <= totalPages);
  return items;
}
