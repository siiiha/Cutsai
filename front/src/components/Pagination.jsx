// AI작성: 페이지 번호를 다섯 개씩 표시하고 이전·다음 페이지로 이동한다.
export default function Pagination({ currentPage, totalPages, onPageChange, label }) {
  const groupSize = 5;
  const firstPage = Math.floor((currentPage - 1) / groupSize) * groupSize + 1;
  return <nav aria-label={label} className="episode-pagination"><button type="button" className="episode-page-group" aria-label="이전 페이지" disabled={currentPage === 1} onClick={() => onPageChange(currentPage - 1)}>‹ 이전</button>{Array.from({ length: Math.min(groupSize, totalPages - firstPage + 1) }, (_, index) => firstPage + index).map(number => <button key={number} type="button" className={`episode-page-number${number === currentPage ? " primary" : ""}`} aria-current={number === currentPage ? "page" : undefined} onClick={() => onPageChange(number)}>{number}</button>)}<button type="button" className="episode-page-group" aria-label="다음 페이지" disabled={currentPage >= totalPages} onClick={() => onPageChange(currentPage + 1)}>다음 ›</button></nav>;
}
