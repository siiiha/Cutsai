-- AI작성: 여러 장면이 회원 소유 이미지를 안전하게 공유하도록 원본과 장면을 분리한다.
CREATE TABLE studio_character_image (
    image_id BIGINT NOT NULL AUTO_INCREMENT,
    member_id BIGINT NOT NULL,
    media_type VARCHAR(16) NOT NULL,
    content MEDIUMBLOB NOT NULL,
    PRIMARY KEY (image_id),
    UNIQUE KEY uq_character_image_owner (member_id, image_id),
    CONSTRAINT fk_character_image_member FOREIGN KEY (member_id)
        REFERENCES member(member_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- AI작성: 복합 외래 키로 다른 회원의 이미지를 장면에서 참조하지 못하게 한다.
CREATE TABLE studio_character_scene (
    scene_id BIGINT NOT NULL AUTO_INCREMENT,
    member_id BIGINT NOT NULL,
    image_id BIGINT NULL,
    dialogue VARCHAR(100) NULL,
    display_order INT NOT NULL,
    PRIMARY KEY (scene_id),
    UNIQUE KEY uq_character_scene_order (member_id, display_order),
    KEY idx_character_scene_image (member_id, image_id),
    CONSTRAINT fk_character_scene_member FOREIGN KEY (member_id)
        REFERENCES member(member_id) ON DELETE CASCADE,
    CONSTRAINT fk_character_scene_image FOREIGN KEY (member_id, image_id)
        REFERENCES studio_character_image(member_id, image_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- AI작성: 기존 캐릭터 이미지 원본을 새 저장소로 복사하고 기존 데이터는 유지한다.
INSERT INTO studio_character_image (member_id, media_type, content)
SELECT member_id, media_type, content
FROM studio_profile_image
WHERE image_kind = 'CHARACTER';

-- AI작성: 이미지나 대사 중 하나라도 있는 회원은 첫 장면으로 이어진다.
INSERT INTO studio_character_scene (member_id, image_id, dialogue, display_order)
SELECT p.member_id, i.image_id, p.character_dialogue, 0
FROM studio_profile p
LEFT JOIN studio_character_image i ON i.member_id = p.member_id
WHERE i.image_id IS NOT NULL OR NULLIF(TRIM(p.character_dialogue), '') IS NOT NULL;
