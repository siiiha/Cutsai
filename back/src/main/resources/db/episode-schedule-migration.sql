-- AI작성: 실행 전 중복 회차명과 50자를 초과하는 이름을 확인하고 정리해야 한다.
ALTER TABLE episode_schedule
    MODIFY episode_label VARCHAR(50) NOT NULL,
    MODIFY stage VARCHAR(20) NOT NULL,
    MODIFY due_date DATE NULL,
    ADD CONSTRAINT uk_episode_member_label UNIQUE (member_id, episode_label),
    ADD INDEX idx_episode_member_completion_due (member_id, completed_at, due_date);
