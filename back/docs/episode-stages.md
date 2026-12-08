# 방 기본 단계 및 회차별 단계 API

AI작성: 2026-12-06. React 구현 인계용. 모든 API는 기존 Bearer 액세스 토큰 인증을 사용한다.

## 데이터와 권한

- 개인 회차: `episode_schedule` + `personal_episode_stage`. 소유자만 조회·편집한다.
- 팀 회차: `team_episode_schedule` + `team_episode_stage`. 현재 방 참여자 모두 기존 회차 편집 권한대로 조회·등록·편집·완료·삭제한다.
- 방 기본값: `workspace_stage`, `team_workspace.stage_version`. 참여자는 조회, 방 생성자만 수정한다.
- 단계 행은 `stage_id`, 소유 회차/방 ID, `name VARCHAR(20)`, 0부터 시작하는 `position`을 저장한다. 배열 순서가 저장 순서다.
- 회차의 `current_stage_id`가 해당 회차 단계 ID를 참조한다. `stage` 컬럼은 기존 호환용 이름 캐시이며 공통 서비스에서 함께 갱신한다. 응답은 실제 단계 행의 이름을 사용한다.
- AI작성: 단계는 최소 1개, 최대 8개이며 개인·팀 회차와 방 기본 단계의 생성·편집에 동일하게 적용한다. 9개 이상은 기존 검증 오류(HTTP 400)로 거절한다. 이름은 입력 기준 1~8자(앞뒤 공백 포함)이며 공백만 입력할 수 없다. 저장 시 앞뒤 공백을 제거한다. 같은 이름의 단계도 허용하지만 ID는 서로 다르다. 다른 회차/방 ID 및 중복 ID는 거절한다.
- 단계 ID는 방 기본값과 회차 간 공유되지 않는다. 이름·순서 변경 시 기존 `stageId`를 반드시 전달한다. 신규 항목은 ID를 생략한다. 요청에서 빠진 기존 ID는 삭제한다.
- 완료는 기존 `completed_at`으로 유지한다. 단계 변경은 완료 여부·완료 시각을 변경하지 않는다. 완료 회차는 100%, 나머지는 `현재 단계의 0 기반 순번 * 100 / 해당 회차 단계 수`의 정수값이다.
- 부모 행 잠금과 `version` 비교로 변경을 직렬화한다. 단계 목록 저장·현재 ID 이동·삭제·일반 필드 수정은 단일 트랜잭션이다. 예외 시 전체 롤백한다. 모든 회차 PATCH에는 최신 `version`이 필요하다. 완료 API도 버전을 증가시키므로 이전 편집 요청은 충돌한다. 편집 요청 한 번당 버전은 1 증가한다. 프런트는 직접 계산하기보다 항상 최신 응답값을 사용한다.
- DB 현재 ID 컬럼은 생성 중 부모→단계→현재 ID 순서 때문에 nullable이다. 단계 소유 FK는 cascade이고 현재 ID 소유 검증과 최소 1개 불변식은 서비스에서 강제한다. 직접 SQL 변경은 이 검증을 우회하므로 금지한다.

## 실제 경로

| 메서드 | 경로 | 용도 |
|---|---|---|
| POST | `/api/team-workspaces` | 방 생성: 기본 5단계도 함께 저장 |
| GET | `/api/team-workspaces/{workspaceId}/stages` | 방 기본 단계·버전 |
| PATCH | `/api/team-workspaces/{workspaceId}/stages` | 생성자만 기본 목록 수정 |
| POST | `/api/episodes` | 개인 회차 등록 |
| POST | `/api/team-workspaces/{workspaceId}/episodes` | 팀 회차 등록 |
| PATCH | `/api/episodes/{episodeId}` | 개인 회차·단계·현재 단계 편집 |
| PATCH | `/api/team-workspaces/{workspaceId}/episodes/{episodeId}` | 팀 회차·단계·현재 단계 편집 |
| PATCH | `/api/episodes/{episodeId}/completion` | 개인 완료/해제 |
| PATCH | `/api/team-workspaces/{workspaceId}/episodes/{episodeId}/completion` | 팀 완료/해제 |
| DELETE | `/api/episodes/{episodeId}` | 개인 삭제 |
| DELETE | `/api/team-workspaces/{workspaceId}/episodes/{episodeId}` | 팀 삭제 |
| GET | `/api/episodes` | 개인 목록 |
| GET | `/api/team-workspaces/{workspaceId}/episodes` | 선택한 팀 방 목록 |
| GET | `/api/episodes/stage-options` | 개인 전체 회차 단계명 옵션 |
| GET | `/api/team-workspaces/{workspaceId}/episodes/stage-options` | 해당 방 전체 회차 단계명 옵션 |
| GET | `/api/dashboard` | 개인 대시보드 |
| GET | `/api/dashboard?workspaceId=10` | 해당 방 대시보드 |

## 방 기본 단계

`GET /api/team-workspaces/default-stages`는 생성 화면에 사용할 기본 단계명 배열을 반환한다. 방 생성 시 `stages` 문자열 배열을 선택적으로 전달하면 방과 해당 단계가 한 트랜잭션으로 생성된다. 생략 또는 null이면 서버 기본값을 사용한다. 빈 배열과 유효하지 않은 이름은 거절한다.

방 생성 요청 `POST /api/team-workspaces`:

```json
{"name":"작업방"}
```

기본값은 콘티 → 선화 → 채색 → 후보정 → 편집이다. 기존 방은 마이그레이션으로 같은 기본값을 받는다.

`GET /api/team-workspaces/10/stages` 응답 예시:

```json
{"success":true,"data":{"version":0,"stages":[{"stageId":101,"name":"콘티","position":0},{"stageId":102,"name":"선화","position":1},{"stageId":103,"name":"채색","position":2},{"stageId":104,"name":"후보정","position":3},{"stageId":105,"name":"편집","position":4}]},"meta":null,"error":null}
```

`PATCH /api/team-workspaces/10/stages` 전체 교체 요청:

```json
{"version":0,"stages":[{"stageId":102,"name":"작화"},{"stageId":101,"name":"기획"},{"name":"검수"}]}
```

응답은 GET과 같은 구조이며 신규 ID와 최신 version을 제공한다. 기존 회차는 변경되지 않으며 이후 생성되는 회차만 새 기본값을 복사한다.

## 회차 등록

개인·팀 등록 요청 형식이 같다. 성공은 HTTP 201, 수정·조회는 200, 삭제는 204다.

```json
{"episodeLabel":"12화","dueDate":"2026-12-20","stages":["기획","작화","검수"]}
```

`stages` 생략/null: 개인은 기존 5단계, 팀은 해당 방 기본값 복사. 빈 배열은 400이다. 기본 현재 단계는 첫 번째다. 등록 시 기존 `stage` 이름 필드는 선택적으로 사용할 수 있으며 복사할 목록에서 일치하는 단계로 시작한다. 중복 이름이면 마지막 일치 단계가 선택되므로 신규 화면은 이 필드를 생략하고 생성 후 ID로 이동한다.

응답 예시(식별자와 버전은 실제 반환값 사용):

```json
{"success":true,"data":{"episodeId":12,"episodeLabel":"12화","stage":"기획","dueDate":"2026-12-20","isCompleted":false,"progress":0,"currentStageId":201,"version":1,"stages":[{"stageId":201,"name":"기획","position":0},{"stageId":202,"name":"작화","position":1},{"stageId":203,"name":"검수","position":2}]},"meta":null,"error":null}
```

## 회차 단계 편집 및 현재 단계 이동

`PATCH /api/episodes/12` 또는 팀 경로에 같은 본문을 전달한다.

아래 예시는 등록 응답 version 1에서 순서대로 편집하는 흐름이다. 각 요청 후 반환된 최신 version을 다음 요청에 사용한다.

이름·순서 변경(현재 ID 201 유지, 저장 후 version 2):

```json
{"version":1,"stages":[{"stageId":202,"name":"선화"},{"stageId":201,"name":"콘티"},{"stageId":203,"name":"최종 검수"}]}
```

현재 단계 이동만(저장 후 version 3):

```json
{"version":2,"currentStageId":203}
```

현재 단계 203을 삭제하고 남는 202로 이동(저장 후 version 4):

```json
{"version":3,"currentStageId":202,"stages":[{"stageId":201,"name":"콘티"},{"stageId":202,"name":"선화"}]}
```

모든 기존 단계를 새 단계로 바꾸는 경우 새 ID를 아직 알 수 없으므로 저장될 배열의 0 기반 위치로 이동 대상을 지정할 수 있다. `currentStagePosition`은 `stages`와 함께만 사용하며 `currentStageId`와 동시 사용은 거절한다. 저장되는 현재 참조는 새로 생성된 단계 ID다.

```json
{"version":4,"currentStagePosition":0,"stages":[{"name":"통합 작업"}]}
```

`episodeLabel`, `dueDate`도 같은 PATCH에 함께 전달할 수 있다. 생략은 유지, `dueDate:null`은 날짜 제거. 편집 요청의 `stage` 이름 입력은 400으로 거절한다. 단계명을 ID로 사용하지 않는다. 응답은 등록과 같은 회차 구조이며 변경된 ID·목록·버전·진행률을 즉시 반영한다.

완료/해제 본문은 기존과 같다:

```json
{"isCompleted":true}
```

## 목록·검색·필터·페이지

예: `GET /api/episodes?search=12&status=inProgress&stage=작화&page=1&size=20` (실제 URL은 한글 인코딩).

팀도 같은 쿼리를 사용한다. `status`: `all`(기본), `inProgress`, `completed`. `search`는 회차명의 대소문자 무시 부분 검색, `stage`는 현재 단계명과 정확히 일치하는 회차만 선택한다. 모든 조건은 AND다. 페이지는 1부터, size는 1~100(기본 20), 최근 등록 ID 순이다. 범위를 벗어난 페이지는 빈 목록이다.

```json
{"success":true,"data":{"items":[{"episodeId":12,"episodeLabel":"12화","stage":"작화","dueDate":"2026-12-20","isCompleted":false,"progress":33,"currentStageId":202,"version":3,"stages":[{"stageId":201,"name":"기획","position":0},{"stageId":202,"name":"작화","position":1},{"stageId":203,"name":"검수","position":2}]}],"page":1,"size":20,"total":1,"totalPages":1},"meta":null,"error":null}
```

현재 구현은 범위 전체 회차와 단계들을 읽은 뒤 Service에서 필터·페이지 처리를 한다. 기존 전체 목록 방식을 확장한 것으로 데이터가 많아지면 DB 페이지 처리 및 단계 일괄 조회 최적화가 필요하다.

옵션 API는 현재 검색·상태·단계 필터·페이지와 무관하게 **선택 범위 전체 회차의 모든 단계명**을 중복 없이 정렬하여 반환한다. 방 기본값에만 있고 아직 회차에서 쓰이지 않는 이름은 제외한다. 빈 범위는 `[]`다.

```json
{"success":true,"data":["검수","기획","작화"],"meta":null,"error":null}
```

## 대시보드

```json
{"success":true,"data":{"totalCount":1,"inProgressCount":1,"completedCount":0,"upcomingEpisodes":[{"episodeId":12,"episodeLabel":"12화","dueDate":"2026-12-20","dDay":14,"stage":"작화","progress":33,"isCompleted":false,"currentStageId":202,"version":3,"stages":[{"stageId":201,"name":"기획","position":0},{"stageId":202,"name":"작화","position":1},{"stageId":203,"name":"검수","position":2}]}]},"meta":null,"error":null}
```

D-day는 한국 날짜 기준이며 마감일 없음은 null, 마감일 오름차순에 날짜 없는 회차는 뒤에 둔다. 완료 회차도 기존 동작대로 목록에 포함한다.

## 오류와 충돌 처리

| HTTP | code | 상황 |
|---|---|---|
| 400 | `VALIDATION-001` | 최소 1개/이름/정수 ID·버전/페이지/상태값 오류, 버전 누락, 타 회차 단계 ID, 중복 ID, 이름 기반 PATCH |
| 400 | `STAGE-001` | 현재 단계를 삭제하면서 유효한 이동 대상을 지정하지 않음 |
| 401 | 기존 인증 오류 | 토큰 없음·무효 |
| 403 | `AUTH-403` | 참여자이지만 방 생성자가 아닌 사용자의 기본 단계 수정 |
| 404 | `RESOURCE-001` | 회차 없음, 다른 개인 회차, 비참여 방, 다른 방에 속한 회차 |
| 409 | `STAGE-409` | 요청 버전보다 먼저 다른 회차/단계 변경이 저장됨 |
| 409 | `RESOURCE-002` | 개인 또는 방 범위 내 회차명 중복 |

```json
{"success":false,"data":null,"meta":null,"error":{"code":"STAGE-409","message":"다른 요청이 먼저 변경했습니다. 다시 조회해 주세요."}}
```

409 수신 시 최신 목록(또는 방 기본 단계)을 다시 조회하고 사용자가 변경 내용을 재검토하게 한다. 이전 본문을 새 버전으로 자동 재전송하지 않는다. 완료 API는 기존 절대 상태 설정 동작이며 별도 버전 입력은 받지 않는다.

## 마이그레이션

운영 DB에는 적용하지 않았다. 신규 DB는 `src/main/resources/db/schema.sql`을 사용한다. 기존 DB는 **새 schema.sql을 먼저 실행하지 말고** 서비스 쓰기를 중단한 상태에서 백업 후 `episode-stage-migration.sql`을 1회 수동 실행한다. 자동 마이그레이션 도구는 추가하지 않았다.

MySQL 8.0.16 이상(CHECK 강제 지원) 기준 예:

```text
mysql --default-character-set=utf8mb4 -h <host> -u <user> -p <database> < src/main/resources/db/episode-stage-migration.sql
```

이 명령은 cmd/bash의 입력 리다이렉션 예시다. 비밀번호는 프롬프트로 입력한다. `--force` 사용 금지. MySQL DDL은 자동 커밋이므로 전체 스크립트가 한 트랜잭션으로 롤백되지 않는다. 재실행용 스크립트가 아니며 실패하면 이미 반영된 DDL을 확인하고 백업 기준으로 복구한다.

스크립트는 구조 변경 전 기존 단계가 기본 5단계 중 하나인지 검사한다. 알 수 없는 값은 먼저 팀 검토로 정리한다. 기존 회차 각각에 5개 행을 만들고 기존 이름에 일치하는 현재 ID를 연결한다. `completed_at`, `updated_at`은 보존하며 기존 회차 version은 0으로 시작한다. 기존 방 기본값도 5개 생성한다.

적용 후 개인·팀 각각 `current_stage_id IS NULL`이 0건인지, 단계와 부모 ID가 일치하는지, 회차당 단계가 5개인지, 백업 대비 완료 시각이 같은지 확인한 뒤 새 서버를 시작한다. 구버전 서버를 함께 운영하면 문자열 stage만 수정하므로 허용하지 않는다.

## 검증 기록

- Mapper SQL은 `StageMapper.java` 계약과 `resources/mappers/StageMapper.xml`로 분리했다.
- 단계명 8자 제한과 권한 검사 공통화까지 반영한 Gradle 회차 관련 테스트 32개 통과, 실패/오류/건너뜀 0개. MySQL 8.4 임시 서버에서 기존 개인·팀 통합 테스트와 새 단계 통합 테스트 6개와 길이·공통 권한 단위 테스트를 함께 실행했다.
- 새 테스트: 기본값 복사·생성자 권한, 현재 단계 삭제 및 완료 시각 보존, 새 단계 전체 교체·일반 필드 실패 시 롤백, 실제 JWT HTTP 목록·옵션·대시보드·409 응답, 동시 이동/삭제 중 한 요청만 성공.
- 구형 스키마 별도 DB에서 SQL 마이그레이션 실행 후 개인 채색/선화, 팀 편집 현재 단계와 완료/미완료 및 기존 완료 시각 보존을 확인했다.
- 운영 DB 미적용. 전체 프로젝트 테스트는 실행하지 않았으며 검증 범위는 회차 기능이다. 위 결과는 앞선 권한 검사 공통화 작업 당시 실행한 기록이며, 이번 문서 정리에서는 테스트를 재실행하지 않았다.

- 2026-12-06 변경: 단계명 최대 8자. DB VARCHAR(20)과 기존 데이터는 유지한다. 기존 9자 이상 단계명을 목록 편집에 포함하면 8자 이하로 수정해야 한다.

????? `upcomingEpisodes`?? ???? ?? ??? ????. `completedCount`? ?? ?? ?? ??? ????.
