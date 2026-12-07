-- AI작성: 선택 작업실 제목 컬럼을 추가한다.
ALTER TABLE studio_profile ADD COLUMN studio_title VARCHAR(20) NULL AFTER member_id;
