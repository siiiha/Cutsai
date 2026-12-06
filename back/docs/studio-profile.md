# 작업실 프로필 API 및 DB 적용

기존 DB에는 [studio-profile-migration.sql](../src/main/resources/db/studio-profile-migration.sql)을 적용한다. 신규 DB에는 기존 `schema.sql`을 사용한다. 개발과 배포 모두 설정은 `studio_profile`, 이미지 원본은 `studio_profile_image.content`에 저장한다. 두 테이블은 계정 영구 삭제 시 함께 삭제된다. 운영 MySQL의 `max_allowed_packet`은 파일당 최대 5MiB와 SQL 요청의 부가 데이터를 수용해야 한다. 애플리케이션 앞단에서 업로드 크기를 제한한다면 이미지 두 장을 한 요청에서 받을 수 있도록 앱의 multipart 상한인 11MiB를 허용한다.

모든 요청에 `Authorization: Bearer {access_token}`을 보낸다.

| 메서드와 경로 | 요청 및 응답 |
| --- | --- |
| GET `/api/account/studio-profile` | `nickname`, `statusMessage`, `characterName`, `characterDialogue`, `hasAvatar`, `hasCharacterImage`를 공통 API 응답의 `data`에 반환 |
| POST `/api/account/studio-profile` | `multipart/form-data`로 저장하고 GET과 같은 구조 반환 |
| GET `/api/account/studio-profile/images/{kind}` | `AVATAR` 또는 `CHARACTER`. 본인의 이미지 바이너리와 MIME 타입을 반환하고 해당 이미지가 없으면 404 반환 |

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
상태 메시지는 최대 22자, 캐릭터 대사는 최대 100자, 캐릭터 이름은 최대 30자다. 기존에 저장된 22자 초과 상태 메시지는 유지되지만, 프로필을 저장할 때는 22자 이하로 수정해야 한다. 빈 값은 기본 상태로 저장한다. 선택 파일은 `avatar` 또는 `characterImage` 파트로 보낸다. PNG와 JPEG만 지원하며 파일당 최대 5MiB와 1,600만 픽셀을 허용한다. 파일을 생략하면 기존 파일을 유지한다. 기본 이미지로 복원할 때는 해당 `reset` 값을 `true`로 보내고 그 파일 파트는 생략한다. 닉네임, 설정, 이미지의 저장과 복원은 하나의 트랜잭션에서 처리한다.

Postman에서 GET으로 현재 상태를 확인하고, form-data의 `settings` 행 콘텐츠 유형을 `application/json`으로 설정한 뒤 두 파일을 추가해 POST를 호출한다. GET 이미지 요청으로 저장 여부를 확인하고, 이후 복원 요청을 보내 404로 바뀌는지 확인한다.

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
