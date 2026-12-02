-- AI작성: 기존 개발 DB에 PNG 파일 저장 테이블을 추가한다. 기존 로컬 파일은 자동 이전하지 않는다.
CREATE TABLE IF NOT EXISTS sound_effect_file (
    storage_key VARCHAR(255) NOT NULL,
    content MEDIUMBLOB NOT NULL,
    PRIMARY KEY (storage_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
