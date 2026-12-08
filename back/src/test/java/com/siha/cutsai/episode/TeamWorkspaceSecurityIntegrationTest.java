package com.siha.cutsai.episode;

import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.siha.cutsai.common.jwt.JwtProvider;
import com.siha.cutsai.episode.mapper.TeamWorkspaceMapper;
import com.siha.cutsai.episode.mapper.TeamWorkspaceMapper.WorkspaceRow;
import com.siha.cutsai.member.mapper.MemberMapper;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

/** AI작성: 실제 JWT 필터와 보안 설정으로 작업방 HTTP 요청을 검증한다. */
@SpringBootTest
class TeamWorkspaceSecurityIntegrationTest {
    /** AI작성: 작업방 목록과 대시보드 모두 누적 집계를 반환하고 비참여자는 거절한다. */
    @Test
    void exposesCompletedCountOnlyToMembers() throws Exception {
        WorkspaceRow room = workspaces.findWorkspace(WORKSPACE_ID, MEMBER_ID).orElseThrow();
        room.completedCount = 5;
        when(workspaces.findWorkspaces(MEMBER_ID)).thenReturn(java.util.List.of(room));
        when(workspaces.findEpisodes(WORKSPACE_ID, MEMBER_ID)).thenReturn(java.util.List.of());
        when(workspaces.countCompletedEpisodes(WORKSPACE_ID)).thenReturn(5L);
        mvc.perform(get("/api/team-workspaces").header("Authorization", memberToken))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.items[0].completedCount").value(5));
        mvc.perform(get("/api/dashboard").param("workspaceId", String.valueOf(WORKSPACE_ID))
                .header("Authorization", memberToken))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.completedCount").value(5));
        when(workspaces.findWorkspace(WORKSPACE_ID, MEMBER_ID)).thenReturn(Optional.empty());
        mvc.perform(get("/api/dashboard").param("workspaceId", String.valueOf(WORKSPACE_ID))
                .header("Authorization", memberToken)).andExpect(status().isNotFound());
    }
    /** AI작성: 본인 ID는 JWT에서만 가져오고 양수가 아닌 방 ID를 거절한다. */
    @Test
    void defaultWorkspaceUsesAuthenticatedMemberAndValidatesInput() throws Exception {
        String path = "/api/members/me/default-workspace";
        mvc.perform(get(path)).andExpect(status().isUnauthorized());
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put(path)
                .header("Authorization", memberToken).contentType("application/json")
                .content("{\"workspaceId\":" + WORKSPACE_ID + "}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.workspaceId").value(WORKSPACE_ID));
        verify(workspaces).setDefaultWorkspace(MEMBER_ID, WORKSPACE_ID);
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put(path)
                .header("Authorization", memberToken).contentType("application/json")
                .content("{\"workspaceId\":0}"))
                .andExpect(status().isBadRequest());
        mvc.perform(get(path).header("Authorization", memberToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.workspaceId").doesNotExist());
    }
    private static final long WORKSPACE_ID = 10L;
    private static final long OWNER_ID = 1L;
    private static final long MEMBER_ID = 2L;
    private static final String TOKEN = "a".repeat(64);
    private static final String WORKSPACE_PATH = "/api/team-workspaces/" + WORKSPACE_ID;
    private static final String INVITATION_PATH = "/api/team-invitations/" + TOKEN;

    @Autowired private WebApplicationContext context;
    @Autowired private JwtProvider jwt;
    @MockitoBean private MemberMapper members;
    @MockitoBean private TeamWorkspaceMapper workspaces;
    // AI작성: 매퍼를 모킹하는 HTTP 권한 테스트는 실제 DB 트랜잭션도 대체한다.
    @MockitoBean private org.springframework.transaction.PlatformTransactionManager transactionManager;
    private MockMvc mvc;
    private String memberToken;

    /** AI작성: 테스트에서 사용할 임시 JWT 서명 키를 생성한다. */
    @DynamicPropertySource
    static void signingKey(DynamicPropertyRegistry properties) {
        byte[] key = new byte[32];
        new SecureRandom().nextBytes(key);
        properties.add("jwt.secret", () -> Base64.getEncoder().encodeToString(key));
    }

    /** AI작성: 활성 팀원의 JWT와 작업방 조회 결과를 준비한다. */
    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        when(members.findAuthenticationState(MEMBER_ID)).thenReturn(Optional.of(new MemberMapper.AuthenticationState(true, 0, false)));
        memberToken = "Bearer " + jwt.createAccessToken(MEMBER_ID, Instant.now());
        WorkspaceRow workspace = new WorkspaceRow();
        workspace.workspaceId = WORKSPACE_ID;
        workspace.ownerId = OWNER_ID;
        workspace.name = "테스트 작업방";
        workspace.inviteToken = TOKEN;
        when(workspaces.findWorkspaceByInviteToken(TOKEN)).thenReturn(Optional.of(workspace));
        when(workspaces.findWorkspace(WORKSPACE_ID, MEMBER_ID)).thenReturn(Optional.of(workspace));
    }

    /** AI작성: 비로그인 사용자는 초대 이름을 볼 수 있지만 참여와 작업방 조회는 할 수 없다. */
    @Test
    void anonymousCanPreviewButCannotJoinOrReadWorkspace() throws Exception {
        mvc.perform(get(INVITATION_PATH))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("테스트 작업방"))
                .andExpect(jsonPath("$.data.token").doesNotExist());
        mvc.perform(post(INVITATION_PATH + "/members")).andExpect(status().isUnauthorized());
        mvc.perform(get(WORKSPACE_PATH + "/episodes")).andExpect(status().isUnauthorized());
        verify(workspaces, never()).insertMember(anyLong(), anyLong());
    }

    /** AI작성: 로그인한 일반 팀원은 생성자 전용 API를 직접 호출해도 거절된다. */
    @Test
    void memberCannotPerformOwnerActions() throws Exception {
        mvc.perform(get(WORKSPACE_PATH + "/invitation").header("Authorization", memberToken))
                .andExpect(status().isForbidden());
        mvc.perform(post(WORKSPACE_PATH + "/invitation").header("Authorization", memberToken))
                .andExpect(status().isForbidden());
        mvc.perform(delete(WORKSPACE_PATH + "/members/" + OWNER_ID).header("Authorization", memberToken))
                .andExpect(status().isForbidden());
        mvc.perform(delete(WORKSPACE_PATH).header("Authorization", memberToken))
                .andExpect(status().isForbidden());
        verify(workspaces, never()).rotateInviteToken(anyLong(), anyLong(), anyString());
        verify(workspaces, never()).removeMember(anyLong(), anyLong(), anyLong());
        verify(workspaces, never()).deleteWorkspace(anyLong(), anyLong());
    }

    /** AI작성: 미참여 회원은 작업방 회차 목록을 조회할 수 없다. */
    @Test
    void nonMemberCannotReadEpisodes() throws Exception {
        when(workspaces.findWorkspace(WORKSPACE_ID, MEMBER_ID)).thenReturn(Optional.empty());

        mvc.perform(get(WORKSPACE_PATH + "/episodes").header("Authorization", memberToken))
                .andExpect(status().isNotFound());
        verify(workspaces, never()).findEpisodes(anyLong(), anyLong());
    }
}
