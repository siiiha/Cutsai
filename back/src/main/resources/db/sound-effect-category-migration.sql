-- AI작성: 기존 DB의 효과음 연결을 보존하며 승인된 여섯 분류로 전환한다.
-- 신규 DB는 schema.sql을 사용하고, 기존 DB는 이 파일을 한 번 적용한다.
START TRANSACTION;
INSERT INTO sound_effect_category (name)
VALUES ('동작'), ('충격'), ('감정·반응'), ('목소리·신체음'), ('사물·환경음'), ('연출')
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- AI작성: 새 분류가 이미 존재해도 기존 소재를 해당 분류에 합친다.
UPDATE sound_effect s
JOIN sound_effect_category old_category ON old_category.category_id = s.category_id
JOIN sound_effect_category new_category ON new_category.name = CASE old_category.name
    WHEN '움직임' THEN '동작'
    WHEN '감정' THEN '감정·반응'
    WHEN '일상' THEN '사물·환경음'
END
SET s.category_id = new_category.category_id
WHERE old_category.name IN ('움직임', '감정', '일상');

-- AI작성: 소재 연결을 옮긴 이전 분류만 제거하며 재실행해도 결과를 유지한다.
DELETE FROM sound_effect_category WHERE name IN ('움직임', '감정', '일상');
COMMIT;