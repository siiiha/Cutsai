# 기본 작업방 및 완료 회차 누적

<!-- AI작성: 기본방 API 구현 단계의 명세다. 완료 누적 API는 후속 단계에서 추가한다. -->

모든 요청은 기존 Bearer JWT 인증을 사용한다. 회원 ID는 JWT에서 가져오며 요청으로 지정하지 않는다.

## 기본방 조회

`GET /api/members/me/default-workspace`

```json
{"success":true,"data":{"workspaceId":12},"meta":null,"error":null}
```

미설정·작업방 삭제·참여 권한 상실은 HTTP 200과 `data.workspaceId: null`을 반환한다. 권한 상실 상태로 저장된 설정은 조회 시 해제한다. 프런트엔드는 기본방 조회 후 기존 작업방 목록에서 이름을 찾고 기존 `GET /api/team-workspaces/{workspaceId}/episodes`로 회차를 조회한다. 대시보드와 회차 관리 페이지 모두 같은 기본방 조회 API를 사용한다. 자동으로 다른 방을 기본방으로 지정하지 않는다.

## 기본방 변경 및 해제

`PUT /api/members/me/default-workspace`

```json
{"workspaceId":12}
```

참여 중인 양수 작업방 ID만 지정 가능하다. `{"workspaceId":null}`은 해제다. 현재 DTO에서는 `{}`도 null로 해석해 해제한다. 성공 응답은 조회 응답과 동일하다. 다른 회원의 설정에는 영향을 주지 않는다. 여러 기기에서 변경하면 DB에서 마지막으로 처리된 변경이 유지된다.

| 상황 | HTTP | 코드 및 처리 |
|---|---|---|
| 미인증·만료된 인증 | 401 | 기존 인증 오류 응답 |
| 0·음수·잘못된 타입 | 400 | 기존 입력 검증 오류 응답 |
| 존재하지 않거나 참여하지 않은 방 지정 | 404 | RESOURCE-001, 작업방을 찾을 수 없습니다. |
| 기본방 미설정·권한 상실 후 조회 | 200 | workspaceId: null |

방 삭제는 외래 키의 ON DELETE SET NULL로 설정을 해제한다. 팀원 내보내기는 참여 해제와 기본방 해제를 같은 트랜잭션으로 처리한다. 지정은 기존 참여 검사와 FOR UPDATE 잠금을 사용해 삭제·내보내기와 직렬화한다. 기존 설정 정리는 회원 ID와 기존 방 ID가 일치하는 경우에만 수행한다.

## DB 및 배포

`member.default_workspace_id`: nullable BIGINT, 회원별 기본방. `team_workspace.deleted_completed_count`: unsigned BIGINT, 기본값 0. 기존 삭제 기록은 복원하지 않는다. 누적 집계 로직은 후속 구현 대상이다.

기존 DB는 `src/main/resources/db/workspace-preferences-completion-migration.sql`을 한 번 적용한 뒤 백엔드를 배포한다. 신규 설치는 schema.sql을 사용한다. 운영 DB에 schema.sql 전체를 실행하지 않는다. DDL은 암묵적 커밋이므로 일부 실패 시 적용 상태부터 확인한다.

## Postman 검증

회원 A/B가 같은 방에 참여한 상태에서 A만 기본방을 지정하고 B의 조회가 null인지 확인한다. A 재로그인 후 설정 유지, null 해제, 비참여 방 지정 404를 확인한다. B 내보내기 후 B의 기본방 null, A의 기본방 유지, 방 삭제 후 A의 기본방 null을 확인한다. 비로그인 401과 workspaceId 0 입력 400도 확인한다.
