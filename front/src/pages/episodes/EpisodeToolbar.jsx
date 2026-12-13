// AI작성: 회차 검색과 필터, 전체 회차에 대한 일괄 작업 도구를 표시한다.
export default function EpisodeToolbar({ selector, statusFilter, onStatusChange, searchInput, onSearchInputChange, onSearch, filter, onFilterChange, stageOptions, completedCount, bulkSaving, loading, loadError, onRemoveCompleted, onAdd }) {
  return <div className="episode-toolbar">
    <div className="episode-filters">
      {/* AI작성: 작업방 선택을 상태 필터와 검색 앞에 배치한다. */}
      {selector}
      <div role="group" aria-label="완료 상태 필터" className="episode-tabs">
        {["전체", "작업 중", "완료"].map(status => (
          <button key={status} type="button" aria-pressed={statusFilter === status} onClick={() => onStatusChange(status)}>{status}</button>
        ))}
      </div>
      <form onSubmit={event => { event.preventDefault(); onSearch(searchInput.trim()); }} className="episode-search">
        <input aria-label="회차명 검색" value={searchInput} onChange={event => onSearchInputChange(event.target.value)} placeholder="회차 검색" />
        <button type="submit">검색</button>
      </form>
      <select aria-label="작업 단계 필터" value={filter} onChange={event => onFilterChange(event.target.value)}>
        <option value="">모든 단계</option>
        {stageOptions.map(stage => <option key={stage} value={stage}>{stage}</option>)}
      </select>
    </div>
    <div className="episode-bulk">
      {/* AI작성: 회차 추가와 완료 회차 삭제 버튼의 크기와 글자 크기를 맞춘다. */}
      <style>{`.episode-bulk .episode-bulk-delete,.episode-bulk .episode-add{width:120px;height:38px;padding:0 8px;font-size:13px}.episode-bulk .episode-add{background:#00dc64;border-color:#00dc64;color:#151a17;font-weight:700}`}</style>
      <button type="button" className="episode-bulk-delete" onClick={onRemoveCompleted} disabled={bulkSaving || loading || loadError || !completedCount}>
        완료 회차 삭제
      </button>
      <button type="button" className="primary episode-add" onClick={onAdd}>＋ 회차 추가</button>
    </div>
  </div>;
}

