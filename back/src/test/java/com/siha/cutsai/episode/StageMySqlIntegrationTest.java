package com.siha.cutsai.episode;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import com.siha.cutsai.common.exception.ApiException;
import com.siha.cutsai.episode.service.*;
import java.util.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/** AI작성: 별도 임시 MySQL에서 복사·권한·삭제·충돌·완료 보존을 검증한다. */
@SpringBootTest
@EnabledIfEnvironmentVariable(named="CUTSAI_STAGE_MYSQL",matches="true")
class StageMySqlIntegrationTest {
 @Autowired EpisodeService episodes;
 @Autowired TeamWorkspaceService teams;
 @Autowired StageService stages;
 @Autowired JdbcTemplate jdbc;
 @Autowired org.springframework.web.context.WebApplicationContext context;
 @Autowired com.siha.cutsai.common.jwt.JwtProvider jwt;
 /** AI작성: 운영 DB 대신 명시적인 테스트 URL만 사용한다. */
 @DynamicPropertySource static void properties(DynamicPropertyRegistry p) {
  p.add("spring.datasource.url",()->System.getenv("STAGE_TEST_DB_URL"));
  p.add("spring.datasource.username",()->"root");p.add("spring.datasource.password",()->"");
  p.add("jwt.secret",()->{byte[] k=new byte[32];new java.security.SecureRandom().nextBytes(k);return Base64.getEncoder().encodeToString(k);});
 }
 /** AI작성: 테스트용 가상 회원을 생성한다. */
 long member() {
  String key=UUID.randomUUID().toString();jdbc.update("INSERT INTO member(email,nickname,password_hash) VALUES (?,?,?)",key+"@example.invalid",key,"test-only");
  return jdbc.queryForObject("SELECT member_id FROM member WHERE nickname=?",Long.class,key);
 }
 /** AI작성: 기본값 복사와 편집 권한, 실제 단계 옵션을 검증한다. */
 @Test void copiesDefaultsAndEnforcesOwner() {
  long owner=member(),other=member();var room=teams.createWorkspace(owner,"단계 테스트");
  teams.joinWorkspace(other,teams.getInvitation(owner,room.workspaceId()).token());
  var first=teams.createEpisode(owner,room.workspaceId(),"기존",null,null);
  var defaults=stages.workspace(owner,room.workspaceId());
  assertEquals(5,defaults.stages().size());
  assertEquals("AUTH-403",assertThrows(ApiException.class,()->stages.editWorkspace(other,room.workspaceId(),Map.of("version",defaults.version(),"stages",List.of(Map.of("name","검수"))))).getCode());
  stages.editWorkspace(owner,room.workspaceId(),Map.of("version",defaults.version(),"stages",List.of(Map.of("name","검수"))));
  var next=teams.createEpisode(other,room.workspaceId(),"신규",null,null);
  assertEquals("검수",next.stage());assertEquals(1,next.stages().size());
  assertEquals(5,teams.listEpisodes(owner,room.workspaceId()).stream().filter(e->e.episodeId()==first.episodeId()).findFirst().orElseThrow().stages().size());
  var custom=teams.createEpisode(owner,room.workspaceId(),"개별",null,null,List.of("검토","출고"));assertEquals(2,custom.stages().size());
  assertTrue(EpisodeService.options(teams.listEpisodes(owner,room.workspaceId())).containsAll(List.of("콘티","검수","출고")));
  assertEquals(1,EpisodeService.page(teams.listEpisodes(owner,room.workspaceId()),"신규","inProgress","검수",1,1).total());
 }
 /** AI작성: 이름·순서 변경은 ID를 유지하며 완료 시각과 롤백을 보존한다. */
 @Test void editsAtomicallyAndPreservesCompletion() {
  long owner=member();var e=episodes.create(owner,"편집",null,null,List.of("초안","출고"));
  long a=e.currentStageId(),b=e.stages().get(1).stageId();
  var renamed=episodes.update(owner,e.episodeId(),Map.of("version",e.version(),"stages",List.of(Map.of("stageId",b,"name","출고"),Map.of("stageId",a,"name","수정"))));
  assertEquals(a,renamed.currentStageId());assertEquals(50,renamed.progress());
  assertEquals("STAGE-001",assertThrows(ApiException.class,()->episodes.update(owner,e.episodeId(),Map.of("version",renamed.version(),"stages",List.of(Map.of("stageId",b,"name","최종"))))).getCode());
  assertEquals("수정",episodes.list(owner).get(0).stage());
  var completed=episodes.complete(owner,e.episodeId(),true);
  var time=jdbc.queryForObject("SELECT completed_at FROM episode_schedule WHERE episode_id=?",java.sql.Timestamp.class,e.episodeId());
  var deleted=episodes.update(owner,e.episodeId(),Map.of("version",completed.version(),"currentStageId",b,"stages",List.of(Map.of("stageId",b,"name","최종"))));
  assertEquals(100,deleted.progress());assertTrue(deleted.isCompleted());assertEquals(b,deleted.currentStageId());
  assertEquals(time,jdbc.queryForObject("SELECT completed_at FROM episode_schedule WHERE episode_id=?",java.sql.Timestamp.class,e.episodeId()));
  assertThrows(ApiException.class,()->episodes.update(owner,e.episodeId(),Map.of("version",deleted.version(),"stages",List.of())));
  assertEquals("STAGE-409",assertThrows(ApiException.class,()->episodes.update(owner,e.episodeId(),Map.of("version",e.version(),"currentStageId",a))).getCode());
 }
 /** AI작성: 신규 단계 전체 교체 및 타 회차 ID, 일반 필드 실패 시 롤백을 검증한다. */
 @Test void replacesAllWithNewStagesAndRollsBackInvalidLabel() {
  long owner=member();var first=episodes.create(owner,"첫째",null,null);
  var other=episodes.create(owner,"둘째",null,null);
  assertThrows(ApiException.class,()->episodes.update(owner,first.episodeId(),Map.of("version",first.version(),"currentStageId",other.currentStageId())));
  assertThrows(ApiException.class,()->episodes.update(owner,first.episodeId(),Map.of("version",first.version(),"episodeLabel","둘째","currentStagePosition",0,"stages",List.of(Map.of("name","신규")))));
  var latest=episodes.list(owner).stream().filter(e->e.episodeId()==first.episodeId()).findFirst().orElseThrow();
  assertEquals(first.version(),latest.version());assertEquals(5,latest.stages().size());
  var next=episodes.update(owner,first.episodeId(),Map.of("version",first.version(),"currentStagePosition",0,"stages",List.of(Map.of("name","신규"))));
  assertEquals("신규",next.stage());assertEquals(1,next.stages().size());assertNotEquals(first.currentStageId(),next.currentStageId());
 }
 /** AI작성: 실제 JWT HTTP 요청에서 목록 필터·옵션·충돌 및 대시보드 응답을 검증한다. */
 @Test void exposesHttpContract() throws Exception {
  long owner=member();var e=episodes.create(owner,"HTTP",null,null,List.of("기획","검수"));
  var mvc=org.springframework.test.web.servlet.setup.MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
  String token="Bearer "+jwt.createAccessToken(owner,java.time.Instant.now());
  mvc.perform(get("/api/episodes")).andExpect(status().isUnauthorized());
  mvc.perform(get("/api/episodes").header("Authorization",token).param("search","http").param("stage","기획").param("status","inProgress").param("size","1"))
   .andExpect(status().isOk()).andExpect(jsonPath("$.data.total").value(1)).andExpect(jsonPath("$.data.items[0].currentStageId").value(e.currentStageId()));
  mvc.perform(get("/api/episodes/stage-options").header("Authorization",token)).andExpect(status().isOk()).andExpect(jsonPath("$.data.length()").value(2));
  mvc.perform(patch("/api/episodes/"+e.episodeId()).header("Authorization",token).contentType("application/json").content("{\"version\":0,\"currentStageId\":"+e.currentStageId()+"}"))
   .andExpect(status().isConflict()).andExpect(jsonPath("$.error.code").value("STAGE-409"));
  mvc.perform(get("/api/dashboard").header("Authorization",token)).andExpect(status().isOk()).andExpect(jsonPath("$.data.upcomingEpisodes[0].stages.length()").value(2));
  mvc.perform(get("/api/episodes").header("Authorization",token).param("page","0")).andExpect(status().isBadRequest());
 }
 /** AI작성: 실제 최초 단계 저장과 유효하지 않은 등록 요청의 사전 거절을 검증한다. */
 @Test void validatesStagesBeforeInsertingEpisode() {
  long owner=member();
  var personal=episodes.create(owner,"사전 검증",null,null,List.of(" 초안 ","검수"));
  assertEquals("초안",personal.stage());
  assertEquals("초안",jdbc.queryForObject("SELECT stage FROM episode_schedule WHERE episode_id=?",String.class,personal.episodeId()));
  assertThrows(ApiException.class,()->episodes.create(owner,"빈 단계",null,null,List.of()));
  assertThrows(ApiException.class,()->episodes.create(owner,"없는 현재 단계","미등록",null,List.of("초안")));
  assertEquals(1,episodes.list(owner).size());
  var room=teams.createWorkspace(owner,"사전 검증");
  var defaults=stages.workspace(owner,room.workspaceId());
  stages.editWorkspace(owner,room.workspaceId(),Map.of("version",defaults.version(),"stages",List.of(Map.of("name","검토"))));
  var team=teams.createEpisode(owner,room.workspaceId(),"기본값",null,null);
  assertEquals("검토",team.stage());
  assertEquals("검토",jdbc.queryForObject("SELECT stage FROM team_episode_schedule WHERE episode_id=?",String.class,team.episodeId()));
  assertThrows(ApiException.class,()->teams.createEpisode(owner,room.workspaceId(),"빈 단계",null,null,List.of()));
  assertEquals(1,teams.listEpisodes(owner,room.workspaceId()).size());
 }
 /** AI작성: 같은 버전으로 동시에 이동·삭제하면 한 요청만 성공하고 참조는 유효하다. */
 @Test void concurrentMoveAndDeleteConflict() throws Exception {
  long owner=member();var e=episodes.create(owner,"경합",null,null,List.of("A","B","C"));
  long b=e.stages().get(1).stageId(),c=e.stages().get(2).stageId();
  var start=new CountDownLatch(1);var pool=Executors.newFixedThreadPool(2);
  try {
   Callable<String> move=()->{start.await();try{episodes.update(owner,e.episodeId(),Map.of("version",e.version(),"currentStageId",b));return "ok";}catch(ApiException x){return x.getCode();}};
   Callable<String> delete=()->{start.await();try{episodes.update(owner,e.episodeId(),Map.of("version",e.version(),"currentStageId",c,"stages",List.of(Map.of("stageId",c,"name","C"))));return "ok";}catch(ApiException x){return x.getCode();}};
   var f1=pool.submit(move);var f2=pool.submit(delete);start.countDown();
   assertEquals(Set.of("ok","STAGE-409"),new HashSet<>(List.of(f1.get(15,TimeUnit.SECONDS),f2.get(15,TimeUnit.SECONDS))));
   var latest=episodes.list(owner).get(0);assertTrue(latest.stages().stream().anyMatch(s->s.stageId().equals(latest.currentStageId())));
  }finally{pool.shutdownNow();}
 }
}
