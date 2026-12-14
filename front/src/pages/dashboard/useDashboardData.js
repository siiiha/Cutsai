import { useEffect, useRef, useState } from "react";
import client from "../../api/client.js";
import { getDefaultWorkspace, getTeamWorkspaces, getEpisodes, teamEpisodeApi } from "../../api/episodeApi.js";
import { EPISODE_FETCH_PAGE_SIZE, getAllEpisodes } from "../../api/episodePagination.js";
import { buildDashboard } from "./dashboardModel.js";

// AI작성: 선택된 작업방의 회차 현황을 대시보드와 미리보기에서 함께 조회한다.
export function useDashboardData() {
  const [view, setView] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const loadVersion = useRef(0);

  // AI작성: 기존 요약과 회차 목록을 함께 조회해 동일한 기준으로 집계한다.
  async function load() {
    const requestVersion = ++loadVersion.current;
    setLoading(true); setError(""); setView(null);
    try {
      // AI작성: 권한 상실로 404가 발생하면 기본방과 참여 목록을 다시 확인한다.
      const fetchWorkspace = async retry => {
        const [preference, rooms] = await Promise.all([getDefaultWorkspace(), getTeamWorkspaces()]);
        const workspaceId = preference.data.data.workspaceId;
        // AI작성: 현재 대시보드 범위의 작업방 이름을 제목에 사용한다.
        const workspaceName = workspaceId == null ? "내 작업방" : rooms.data.data.items.find(room => String(room.workspaceId) === String(workspaceId))?.name || "작업방";
        if (requestVersion !== loadVersion.current) return null;
        // AI작성: 기본방이 없으면 개인 회차를 내 작업방의 기본 화면으로 사용한다.
        const api = workspaceId == null ? { getEpisodes } : teamEpisodeApi(workspaceId);
        try {
          const [summary, first] = await Promise.all([client.get("/dashboard", workspaceId == null ? undefined : { params: { workspaceId } }), api.getEpisodes({ page: 1, size: EPISODE_FETCH_PAGE_SIZE })]);
          // AI작성: 병렬 조회한 첫 페이지를 재사용하고 최초 페이지 수를 유지한다.
          const episodes = await getAllEpisodes(api.getEpisodes, { firstPage: first.data.data, refreshTotalPages: false });
          return { summary, episodes, workspaceName };
        } catch (error) {
          if (workspaceId != null && retry && error.response?.status === 404) return fetchWorkspace(false);
          throw error;
        }
      };
      const result = await fetchWorkspace(true);
      if (!result) return;
      const { summary, episodes, workspaceName } = result;
      if (requestVersion === loadVersion.current) setView({ ...buildDashboard(episodes, summary.data.data), workspaceName, inProgress: summary.data.data.inProgressCount, completed: summary.data.data.completedCount });
    } catch (error) {
      if (requestVersion === loadVersion.current) setError("작업실을 불러오지 못했습니다. 다시 시도해 주세요.");
    }
    finally { if (requestVersion === loadVersion.current) setLoading(false); }
  }
  useEffect(() => { load(); return () => { loadVersion.current += 1; }; }, []);

  // AI작성: 작업 현황에는 완료되지 않은 회차만 표시한다.
  const active = view?.items.filter(item => !item.isCompleted) || [];
  return { view, error, loading, load, active };
}
