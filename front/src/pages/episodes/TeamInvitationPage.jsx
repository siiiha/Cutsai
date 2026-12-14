import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { joinTeamWorkspace, previewTeamInvitation } from "../../api/episodeApi.js";
import { useAuthStore } from "../../stores/useAuthStore.js";

const EXPIRED = "초대 링크가 만료됐어요. 방을 만든 사람에게 새 링크를 요청해 주세요.";

// AI작성: 참여 전에 작업방 이름만 보여주고 인증 상태에 맞게 참여를 안내한다.
export default function TeamInvitation() {
  const { token } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const accessToken = useAuthStore(state => state.accessToken);
  const [name, setName] = useState("");
  const [joined, setJoined] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);

  // AI작성: 초대 안내 응답에서 현재 회원의 기존 참여 여부를 확인한다.
  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true); setError(""); setJoined(null); setName("");
      try {
        const preview = await previewTeamInvitation(token);
        if (!active) return;
        setName(preview.data.data.name);
        if (accessToken && preview.data.data.workspaceId != null) {
          setJoined({ workspaceId: preview.data.data.workspaceId });
        }
      } catch (requestError) {
        if (active) setError(requestError.response?.data?.error?.code === "INVITATION-001" ? EXPIRED : "초대 정보를 확인하지 못했어요. 다시 시도해 주세요.");
      } finally { if (active) setLoading(false); }
    }
    load();
    return () => { active = false; };
  }, [token, accessToken]);

  // AI작성: 참여는 버튼 입력으로만 실행하고 중복 요청을 막는다.
  async function join() {
    if (pending.current) return;
    pending.current = true; setBusy(true); setError("");
    try {
      const room = (await joinTeamWorkspace(token)).data.data;
      navigate("/episodes", { replace: true, state: { workspaceId: room.workspaceId } });
    } catch (requestError) {
      setError(requestError.response?.data?.error?.code === "INVITATION-001" ? EXPIRED : "작업방에 참여하지 못했어요. 다시 시도해 주세요.");
    } finally { pending.current = false; setBusy(false); }
  }

  return <div className="auth team-invitation">
    {/* AI작성: 초대 안내와 참여 버튼을 가운데 정렬하고 작은 화면에서 카드가 넘치지 않게 한다. */}
    <style>{`.auth .team-invitation-card{width:min(360px,calc(100% - 32px));padding:32px 28px;text-align:center}.team-invitation-card h1{margin:0;font-size:16px;font-weight:700;color:var(--studio-green)}.team-invitation-card .team-invitation-name{margin:14px 0 0;color:var(--studio-ink);font-size:30px;font-weight:800;line-height:1.25;overflow-wrap:anywhere}.team-invitation-card p:not(.team-invitation-name){margin:12px 0 0;overflow-wrap:anywhere}.team-invitation-card .team-invitation-action{display:inline-flex;align-items:center;justify-content:center;min-height:42px;margin-top:24px;padding:0 20px;border:1px solid #00dc64;border-radius:9px;background:#00dc64;color:#151a17;font-weight:700;text-decoration:none;cursor:pointer}.team-invitation-card .team-invitation-action:disabled{opacity:.6;cursor:default}`}</style>
    <div className="card team-invitation-card"><h1>팀 작업방 초대</h1>
    {loading ? <p role="status">초대 정보를 확인하고 있어요.</p> : <>
      {/* AI작성: 초대받은 작업방 이름을 제목 아래에 강조한다. */}
      {name && <p className="team-invitation-name">{name}</p>}
      {error && <p role="alert">{error}</p>}
      {!error && (accessToken ? joined ? <button className="primary team-invitation-action" type="button" onClick={() => navigate("/episodes", { replace: true, state: { workspaceId: joined.workspaceId } })}>작업방으로 이동</button> : <button className="primary team-invitation-action" type="button" disabled={busy} onClick={join}>{busy ? "참여 중" : "팀 작업방 참여"}</button> : <Link className="team-invitation-action" to="/login" state={{ from: location }}>로그인하고 참여하기</Link>)}
    </>}
  </div></div>;
}
