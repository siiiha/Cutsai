USE cutsai;

CREATE TABLE IF NOT EXISTS member (
                                      member_id BIGINT NOT NULL AUTO_INCREMENT,
                                      email VARCHAR(254) NOT NULL,
    nickname VARCHAR(50) NOT NULL,
    -- AI작성: 회원별 기본 작업방이며 미설정은 NULL이다.
    default_workspace_id BIGINT NULL,
    password_hash VARCHAR(255) NOT NULL,
    -- AI작성: 관리자는 운영자가 DB에서 직접 지정하며 기본 회원은 관리자가 아니다.
    is_admin BOOLEAN NOT NULL DEFAULT FALSE,
    -- AI작성: 탈퇴 요청 시각을 UTC로 보관하며 NULL은 활성 계정이다.
    deleted_at DATETIME NULL,
    -- AI작성: 탈퇴 전 발급된 액세스 토큰을 복구 후에도 구분하기 위한 버전이다.
    token_version BIGINT NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (member_id),
    UNIQUE KEY uk_member_email (email),
    UNIQUE KEY uk_member_nickname (nickname)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- AI작성: 소재 분류는 데이터로 관리하고 승인된 소재만 공개한다.
CREATE TABLE IF NOT EXISTS sound_effect_category (
    category_id BIGINT NOT NULL AUTO_INCREMENT,
    name VARCHAR(30) NOT NULL,
    PRIMARY KEY (category_id),
    UNIQUE KEY uk_sound_effect_category_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- AI작성: 검색과 권리 정보, 저장소의 파일 식별자를 관리한다.
CREATE TABLE IF NOT EXISTS sound_effect (
    sound_effect_id BIGINT NOT NULL AUTO_INCREMENT,
    category_id BIGINT NOT NULL,
    name VARCHAR(100) NOT NULL,
    storage_key VARCHAR(255) NOT NULL,
    creator VARCHAR(100) NULL,
    created_on DATE NULL,
    source VARCHAR(500) NULL,
    permission_basis TEXT NULL,
    usage_terms TEXT NULL,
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

-- AI작성: 개발 환경의 PNG 파일을 소재 메타데이터와 별도로 저장한다.
CREATE TABLE IF NOT EXISTS sound_effect_file (
    storage_key VARCHAR(255) NOT NULL,
    content MEDIUMBLOB NOT NULL,
    PRIMARY KEY (storage_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- AI작성: 소재별 검색 태그는 중복 없이 별도 행으로 관리한다.
CREATE TABLE IF NOT EXISTS sound_effect_tag (
    sound_effect_id BIGINT NOT NULL,
    tag VARCHAR(50) NOT NULL,
    PRIMARY KEY (sound_effect_id, tag),
    KEY idx_sound_effect_tag (tag),
    CONSTRAINT fk_sound_effect_tag_item FOREIGN KEY (sound_effect_id) REFERENCES sound_effect (sound_effect_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- AI작성: 현재 화면에서 사용하는 기본 분류를 중복 없이 등록한다.
INSERT INTO sound_effect_category (name) VALUES ('동작'), ('충격'), ('감정·반응'), ('목소리·신체음'), ('사물·환경음'), ('연출')
ON DUPLICATE KEY UPDATE name = VALUES(name);

CREATE TABLE IF NOT EXISTS episode_schedule (
                                                episode_id BIGINT NOT NULL AUTO_INCREMENT,
                                                member_id BIGINT NOT NULL,
                                                episode_label VARCHAR(50) NOT NULL,
    stage VARCHAR(20) NOT NULL,
    current_stage_id BIGINT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    due_date DATE NULL,
    completed_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (episode_id),
    UNIQUE KEY uk_episode_member_label (member_id, episode_label),
    KEY idx_episode_member_completion_due (member_id, completed_at, due_date),
    KEY idx_episode_schedule_member_id (member_id),
    CONSTRAINT fk_episode_schedule_member_cascade
    /* AI작성: 회원 탈퇴 시 소유한 회차 일정도 함께 삭제한다. */
    FOREIGN KEY (member_id) REFERENCES member (member_id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS email_verification (
                                                  email VARCHAR(254) NOT NULL,
    purpose VARCHAR(30) NOT NULL,
    code_hash VARCHAR(255) NOT NULL,
    expires_at DATETIME NOT NULL,
    verified_at DATETIME NULL,
    failed_attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
    resend_window_started_at DATETIME NULL,
    resend_count TINYINT UNSIGNED NOT NULL DEFAULT 0,
    PRIMARY KEY (email, purpose)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS login_rate_limit (
                                                limit_scope VARCHAR(30) NOT NULL,
    subject_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    failure_count TINYINT UNSIGNED NOT NULL DEFAULT 0,
    locked_until DATETIME NULL,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (limit_scope, subject_hash)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS refresh_token (
                                             refresh_token_id BIGINT NOT NULL AUTO_INCREMENT,
                                             member_id BIGINT NOT NULL,
                                             token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    expires_at DATETIME NOT NULL,
    revoked_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (refresh_token_id),
    UNIQUE KEY uk_refresh_token_hash (token_hash),
    KEY idx_refresh_token_member_id (member_id),
    CONSTRAINT fk_refresh_token_member_cascade
    /* AI작성: 회원 탈퇴 시 해당 회원의 리프레시 토큰도 함께 삭제한다. */
    FOREIGN KEY (member_id) REFERENCES member (member_id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- AI작성: 회원별 작업실 설정과 원본 이미지 보관 테이블이다.
CREATE TABLE IF NOT EXISTS studio_profile (
    member_id BIGINT NOT NULL PRIMARY KEY,
-- AI작성: 선택 작업실 제목 컬럼을 추가한다.
    studio_title VARCHAR(20) NULL,
    status_message VARCHAR(100) NULL,
    character_name VARCHAR(30) NULL,
    character_dialogue VARCHAR(100) NULL,
    FOREIGN KEY (member_id) REFERENCES member(member_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS studio_profile_image (
    member_id BIGINT NOT NULL,
    image_kind VARCHAR(16) NOT NULL,
    media_type VARCHAR(16) NOT NULL,
    content MEDIUMBLOB NOT NULL,
    PRIMARY KEY (member_id, image_kind),
    FOREIGN KEY (member_id) REFERENCES studio_profile(member_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- AI작성: 개인 회차를 보존하면서 작업방과 구성원, 팀 회차를 별도로 관리한다.
CREATE TABLE IF NOT EXISTS team_workspace (
    workspace_id BIGINT NOT NULL AUTO_INCREMENT,
    owner_id BIGINT NOT NULL,
    name VARCHAR(50) NOT NULL,
    stage_version BIGINT NOT NULL DEFAULT 0,
    -- AI작성: 완료 상태로 삭제한 회차 수를 누적한다.
    deleted_completed_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
    invite_token CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (workspace_id),
    UNIQUE KEY uk_workspace_invite_token (invite_token),
    CONSTRAINT fk_workspace_owner FOREIGN KEY (owner_id) REFERENCES member (member_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- AI작성: 같은 회원이 같은 작업방에 중복 참여하지 못하게 한다.
CREATE TABLE IF NOT EXISTS team_workspace_member (
    workspace_id BIGINT NOT NULL,
    member_id BIGINT NOT NULL,
    joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (workspace_id, member_id),
    CONSTRAINT fk_workspace_member_workspace FOREIGN KEY (workspace_id) REFERENCES team_workspace (workspace_id) ON DELETE CASCADE,
    CONSTRAINT fk_workspace_member_member FOREIGN KEY (member_id) REFERENCES member (member_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- AI작성: 회차명은 방 안에서만 중복을 제한하고 방 삭제 시 팀 회차도 삭제한다.
CREATE TABLE IF NOT EXISTS team_episode_schedule (
    episode_id BIGINT NOT NULL AUTO_INCREMENT,
    workspace_id BIGINT NOT NULL,
    episode_label VARCHAR(50) NOT NULL,
    stage VARCHAR(20) NOT NULL,
    current_stage_id BIGINT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    due_date DATE NULL,
    completed_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (episode_id),
    UNIQUE KEY uk_team_episode_workspace_label (workspace_id, episode_label),
    CONSTRAINT fk_team_episode_workspace FOREIGN KEY (workspace_id) REFERENCES team_workspace (workspace_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- AI작성: 방 기본값과 개인·팀 회차별 독립 단계 목록을 저장한다.
CREATE TABLE IF NOT EXISTS workspace_stage (
 stage_id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 workspace_id BIGINT NOT NULL, name VARCHAR(20) NOT NULL, position INT NOT NULL,
 KEY idx_workspace_stage (workspace_id, position),
 FOREIGN KEY (workspace_id) REFERENCES team_workspace(workspace_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS personal_episode_stage (
 stage_id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 episode_id BIGINT NOT NULL, name VARCHAR(20) NOT NULL, position INT NOT NULL,
 UNIQUE KEY uk_personal_stage_owner (episode_id, stage_id),
 KEY idx_personal_stage_order (episode_id, position),
 FOREIGN KEY (episode_id) REFERENCES episode_schedule(episode_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS team_episode_stage (
 stage_id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 episode_id BIGINT NOT NULL, name VARCHAR(20) NOT NULL, position INT NOT NULL,
 UNIQUE KEY uk_team_stage_owner (episode_id, stage_id),
 KEY idx_team_stage_order (episode_id, position),
 FOREIGN KEY (episode_id) REFERENCES team_episode_schedule(episode_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- AI작성: 작업방 삭제 시 회원의 기본방 설정을 자동 해제한다.
ALTER TABLE member ADD CONSTRAINT fk_member_default_workspace FOREIGN KEY (default_workspace_id) REFERENCES team_workspace(workspace_id) ON DELETE SET NULL;
