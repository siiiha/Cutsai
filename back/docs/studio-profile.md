# 작업실 프로필 API 및 DB 적용

<!-- AI작성: 승인된 장면 규칙과 별도 API 및 배포 절차를 정의한다. -->
## 캐릭터 장면

기존 단일 캐릭터 프로필 API는 유지하며, 아래 API는 별도 장면 저장소를 사용한다. 두 저장소는 자동으로 동기화되지 않는다.
기존 DB는 `studio-character-scene-migration.sql`을 배포 전에 한 번 적용한다. 신규 DB는 `schema.sql` 적용 후 같은 마이그레이션을 한 번 적용한다.
장면 테이블 생성 후 `studio-scene-name-migration.sql`을 배포 전에 한 번 적용한다. 기존 장면의 이름은 null로 유지된다.
DB 모델은 해당 SQL의 `studio_character_image`(회원 소유 원본), `studio_character_scene`(이미지 참조·이름·대사·순서)이며 복합 외래 키로 소유권을 제한한다.

모든 경로의 기준은 `/api/account/studio-profile/scenes`이며 Bearer 인증이 필요하다. 회원 번호는 인증 정보에서만 가져온다.

| 메서드·하위 경로 | 동작 |
| --- | --- |
| GET | 본인 장면 배열 조회. 미등록은 `data: []` |
| POST | multipart 전체 저장. `settings`는 application/json, `images`는 반복 파일 파트 |
| DELETE `/{sceneId}` | 본인 장면 삭제 후 남은 배열 반환. 없거나 타인 소유면 404 |
| GET `/images/{imageId}` | 본인 이미지 바이너리. 없거나 타인 소유면 404 |

`settings` 예: `{"scenes":[{"fileIndex":0,"dialogue":"안녕!"},{"imageId":12,"dialogue":null},{"dialogue":"대사만 있는 장면"}]}`.
`fileIndex`는 이번 요청의 `images` 배열에서 0부터 시작하는 위치다. 기존 이미지를 유지하거나 공유하려면 GET 응답의 `imageId`를 전달한다.
한 장면에서 `imageId`와 `fileIndex`를 동시에 지정할 수 없다. 모든 업로드 파일은 장면에서 참조해야 한다.
최대 10개, 각 장면은 이미지 또는 대사 중 하나가 필수다. 선택 항목 `sceneName`은 공백 제거 전 최대 30자이며 공백만 입력하거나 생략하면 null로 저장한다. 대사는 공백 제거 전 최대 100자이며 공백만 입력하면 미입력이다.
PNG/JPEG만 허용하고 파일당 5MiB, 1,600만 픽셀 이하로 제한한다. 기존 서버 요청 전체 제한 11MiB도 적용된다.
큰 파일 여러 개는 기존 장면을 포함한 목록에 일부 이미지를 추가 저장한 뒤 반환된 imageId를 다음 요청에서 재사용한다.
목록 순서가 `displayOrder`(0부터)가 된다. `{"scenes":[]}`는 전체 삭제다. 목록에 빠진 장면은 삭제되며 미사용 이미지는 정리된다.
저장·삭제는 전체 교체 트랜잭션으로 처리하며 sceneId가 새로 발급되므로 클라이언트는 응답 목록으로 상태를 갱신해야 한다.
동일 회원 저장은 회원 행 잠금으로 직렬화하며 마지막 성공 요청의 목록이 최종 상태다.
응답 예: `{"sceneId":1,"imageId":12,"dialogue":"안녕!","displayOrder":0,"sceneName":"기본"}`(공통 응답 data 배열의 원소).
미인증은 401, 입력·파일 오류는 400, 없는 장면·이미지는 404다. 조회 응답은 no-store다.

Postman 검증: 로그인 후 빈 목록 조회 → images와 settings로 저장 → imageId 바이너리 조회 → 기존 imageId 재사용·공유 → 목록 순서를 바꿔 재저장 → DELETE → 빈 목록 저장을 확인한다.
11개 장면, 101자 대사, 빈 장면, 잘못된 파일 인덱스, 위장 이미지가 400인지 확인한다. 다른 계정 토큰으로 장면 삭제·이미지 조회·참조가 404인지 확인한다.
마이그레이션 검증은 기존 이미지 전용·대사 전용·둘 다 있는 회원을 준비해 최초 장면과 원본 보존을 확인한다.

기존 DB에는 [studio-profile-migration.sql](../src/main/resources/db/studio-profile-migration.sql)을 적용한다. 신규 DB에는 기존 `schema.sql`을 사용한다. 개발과 배포 모두 설정은 `studio_profile`, 이미지 원본은 `studio_profile_image.content`에 저장한다. 두 테이블은 계정 영구 삭제 시 함께 삭제된다. 운영 MySQL의 `max_allowed_packet`은 파일당 최대 5MiB와 SQL 요청의 부가 데이터를 수용해야 한다. 애플리케이션 앞단에서 업로드 크기를 제한한다면 이미지 두 장을 한 요청에서 받을 수 있도록 앱의 multipart 상한인 11MiB를 허용한다.

모든 요청에 `Authorization: Bearer {access_token}`을 보낸다.

| 메서드와 경로 | 요청 및 응답 |
| --- | --- |
| GET `/api/account/studio-profile` | `nickname`, `statusMessage`, `characterName`, `characterDialogue`, `hasAvatar`, `hasCharacterImage`, `hasBackground`를 공통 API 응답의 `data`에 반환 |
| POST `/api/account/studio-profile` | `multipart/form-data`로 저장하고 GET과 같은 구조 반환 |
| GET `/api/account/studio-profile/images/{kind}` | `AVATAR`, `CHARACTER` 또는 `BACKGROUND`. 본인의 이미지 바이너리와 MIME 타입을 반환하고 해당 이미지가 없으면 404 반환 |

POST의 `settings` 파트는 `application/json`으로 전송한다.

```json
{
  "nickname": "컷사이",
  "statusMessage": "작업 중",
  "characterName": "루카",
  "characterDialogue": "오늘도 함께 작업해요!",
  "resetAvatar": false,
  "resetCharacterImage": false
}
```

<!-- AI작성: 한 줄 메시지의 서버 검증 제한을 프론트 입력과 일치시킨다. -->
상태 메시지는 최대 22자, 캐릭터 대사는 최대 100자, 캐릭터 이름은 최대 30자다. 기존에 저장된 22자 초과 상태 메시지는 수정하지 않으면 그대로 유지하면서 다른 설정을 저장할 수 있다. 새로 변경하는 메시지는 22자 이하여야 한다. 빈 값은 기본 상태로 저장한다. 선택 파일은 `avatar`, `characterImage` 또는 `background` 파트로 보낸다. PNG와 JPEG만 지원하며 파일당 최대 5MiB와 1,600만 픽셀을 허용한다. 파일을 생략하면 기존 파일을 유지한다. 기본 이미지로 복원할 때는 해당 `reset` 값을 `true`로 보내고 그 파일 파트는 생략한다. 닉네임, 설정, 이미지의 저장과 복원은 하나의 트랜잭션에서 처리한다.

Postman에서 GET으로 현재 상태를 확인하고, form-data의 `settings` 행 콘텐츠 유형을 `application/json`으로 설정한 뒤 선택한 파일을 추가해 POST를 호출한다. GET 이미지 요청으로 저장 여부를 확인하고, 이후 복원 요청을 보내 404로 바뀌는지 확인한다.

<!-- AI작성: 작업실 제목의 입력과 배포 규칙을 기록한다. -->
## 작업실 제목
GET/POST 응답 data에 `studioTitle`이 추가된다. 기존 경로와 닉네임 변경은 유지한다.
settings 요청 예: `{"nickname":"컷사이","studioTitle":"나의 작업실"}`.
응답 data 예: `{"nickname":"컷사이","studioTitle":"나의 작업실","statusMessage":null,"characterName":null,"characterDialogue":null,"hasAvatar":false,"hasCharacterImage":false}`.
선택 입력이며 최대 20 UTF-16 단위다. 공백 제거 전 길이를 검증하고 앞뒤 공백을 제거하며 내부 공백은 유지한다.
생략/null은 기존 제목 유지, 빈 문자열/공백만 입력하면 null로 초기화한다. 기존 회원은 null이다.
프런트 표시: `studioTitle ?? (nickname + '의 작업실')`.
인증 회원 번호만 사용한다. 길이 초과는 400, 미인증은 401이다.
DB: `studio_profile.studio_title VARCHAR(20) NULL`.
기존 DB는 studio-profile-migration.sql 적용 이후 studio-title-migration.sql을 배포 전에 한 번 실행한다.
신규 DB는 schema.sql만 사용한다. 기존 데이터 갱신은 필요 없다.
Postman: 저장/조회, 생략 시 유지, 빈 값 초기화, 20자 성공/21자 거절 및 다른 회원 번호 전달 시 본인만 수정됨을 확인한다.

<!-- AI작성: 작업실 배경은 프로필 이미지와 같은 본인 소유 저장소를 사용한다. -->
## 작업실 배경
프로필 GET/POST 응답의 `hasBackground`로 배경 등록 여부를 확인한다. `GET /api/account/studio-profile/images/BACKGROUND`는 인증된 회원의 배경을 반환한다.
프로필 POST의 선택 파일 `background`로 배경을 저장하고, `settings.resetBackground`를 true로 보내면 기본 배경으로 복원한다. 둘을 함께 보내면 400이며 생략하면 기존 배경을 유지한다.
배경은 PNG/JPEG, 파일당 5MiB와 1,600만 픽셀 이하만 허용하고 기존 `studio_profile_image`에 `BACKGROUND` 종류로 저장한다. 별도 DB 구조 변경은 없다.
Postman: 배경 업로드·조회·생략 시 유지·복원·타인 접근 차단과 형식·용량 초과를 확인한다.
