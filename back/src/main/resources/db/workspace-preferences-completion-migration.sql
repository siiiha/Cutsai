-- AI작성: 기존 DB에 한 번만 적용한다. 운영 DB에 schema.sql 전체를 실행하지 않는다.
USE cutsai;
-- AI작성: 기존 회원은 기본방 미설정으로 시작한다. 참여 권한은 서비스에서 검증한다.
ALTER TABLE member ADD COLUMN default_workspace_id BIGINT NULL;
-- AI작성: 과거 삭제 기록은 복원하지 않고 누적 수를 0부터 시작한다.
ALTER TABLE team_workspace ADD COLUMN deleted_completed_count BIGINT UNSIGNED NOT NULL DEFAULT 0;
-- AI작성: 방 삭제는 DB에서 자동 해제하고 참여 권한 상실은 서비스에서 처리한다.
ALTER TABLE member ADD CONSTRAINT fk_member_default_workspace FOREIGN KEY (default_workspace_id) REFERENCES team_workspace(workspace_id) ON DELETE SET NULL;
-- AI작성: DDL은 암묵적으로 커밋된다. 일부 실패 시 적용 상태 확인 후 미적용 구문만 실행한다.
-- AI작성: DB 적용 후 백엔드를 배포한다. 이 파일은 자동 실행되지 않는다.
