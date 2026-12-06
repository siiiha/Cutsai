-- AI작성: 기존 탈퇴 시각과 NULL 값을 보존하고 컬럼 이름만 변경한다.
-- 기존 DB에서 한 번 실행하며 애플리케이션의 매퍼 변경과 함께 적용한다.
ALTER TABLE member RENAME COLUMN withdrawn_at TO deleted_at;