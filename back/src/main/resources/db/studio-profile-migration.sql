-- AI작성: 회원별 작업실 설정과 원본 이미지 보관 테이블이다.
CREATE TABLE IF NOT EXISTS studio_profile (
    member_id BIGINT NOT NULL PRIMARY KEY,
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
