-- AI작성: 기존 DB에 한 번만 적용한다. 운영 적용 전 백업과 대상 스키마를 확인한다.
ALTER TABLE member ADD COLUMN is_admin BOOLEAN NOT NULL DEFAULT FALSE AFTER password_hash;

-- AI작성: 분류 이름은 관리자와 검색 화면이 공유한다.
CREATE TABLE sound_effect_category (
    category_id BIGINT NOT NULL AUTO_INCREMENT,
    name VARCHAR(30) NOT NULL,
    PRIMARY KEY (category_id),
    UNIQUE KEY uk_sound_effect_category_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- AI작성: 소재 정보와 공개 승인에 필요한 권리 정보를 저장한다.
CREATE TABLE sound_effect (
    sound_effect_id BIGINT NOT NULL AUTO_INCREMENT,
    category_id BIGINT NOT NULL,
    name VARCHAR(100) NOT NULL,
    storage_key VARCHAR(255) NOT NULL,
    creator VARCHAR(100) NOT NULL,
    created_on DATE NOT NULL,
    source VARCHAR(500) NOT NULL,
    permission_basis TEXT NOT NULL,
    usage_terms TEXT NOT NULL,
    is_public BOOLEAN NOT NULL DEFAULT FALSE,
    created_by BIGINT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (sound_effect_id),
    UNIQUE KEY uk_sound_effect_storage_key (storage_key),
    KEY idx_sound_effect_public_category (is_public, category_id),
    CONSTRAINT fk_sound_effect_category FOREIGN KEY (category_id) REFERENCES sound_effect_category (category_id),
    CONSTRAINT fk_sound_effect_creator FOREIGN KEY (created_by) REFERENCES member (member_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- AI작성: 소재 삭제 시 연결 태그도 함께 삭제한다.
CREATE TABLE sound_effect_tag (
    sound_effect_id BIGINT NOT NULL,
    tag VARCHAR(50) NOT NULL,
    PRIMARY KEY (sound_effect_id, tag),
    KEY idx_sound_effect_tag (tag),
    CONSTRAINT fk_sound_effect_tag_item FOREIGN KEY (sound_effect_id) REFERENCES sound_effect (sound_effect_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO sound_effect_category (name) VALUES ('움직임'), ('충격'), ('감정'), ('일상');
