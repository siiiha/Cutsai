-- AI작성: 기존 장면을 보존하면서 선택적인 장면 이름을 추가한다.
ALTER TABLE studio_character_scene ADD COLUMN scene_name VARCHAR(30) NULL AFTER dialogue;
