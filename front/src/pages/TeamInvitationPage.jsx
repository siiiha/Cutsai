import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import Brand from "../components/Brand.jsx";
import { getTeamInvitation, getTeamWorkspaces, joinTeamWorkspace, previewTeamInvitation } from "../api/episodeApi.js";
import { useAuthStore } from "../stores/useAuthStore.js";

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

  // AI작성: 유효한 초대와 현재 회원의 기존 참여 여부를 확인한다.
  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true); setError(""); setJoined(null); setName("");
      try {
        const preview = await previewTeamInvitation(token);
        if (!active) return;
        setName(preview.data.data.name);
        if (accessToken) {
          const rooms = (await getTeamWorkspaces()).data.data.items;
          const invitations = await Promise.all(rooms.map(room => getTeamInvitation(room.workspaceId)));
          if (active) setJoined(rooms.find((room, index) => invitations[index].data.data.token === token) || null);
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

  return <div className="auth"><div className="card"><Brand /><h1>팀 작업방 초대</h1>
    {loading ? <p role="status">초대 정보를 확인하고 있어요.</p> : <>
      {name && <p><strong>{name}</strong> 작업방에 초대받았어요.</p>}
      {error && <p role="alert">{error}</p>}
      {!error && (accessToken ? joined ? <button className="primary" type="button" onClick={() => navigate("/episodes", { replace: true, state: { workspaceId: joined.workspaceId } })}>작업방으로 이동</button> : <button className="primary" type="button" disabled={busy} onClick={join}>{busy ? "참여 중..." : "팀 작업방 참여"}</button> : <Link to="/login" state={{ from: location }}>로그인하고 참여하기</Link>)}
    </>}
  </div></div>;
}
