-- AI작성: 기존 권리 정보를 보존하면서 새 소재 등록 시 해당 항목을 생략할 수 있게 한다.
ALTER TABLE sound_effect
    MODIFY COLUMN creator VARCHAR(100) NULL,
    MODIFY COLUMN created_on DATE NULL,
    MODIFY COLUMN source VARCHAR(500) NULL,
    MODIFY COLUMN permission_basis TEXT NULL,
    MODIFY COLUMN usage_terms TEXT NULL;
