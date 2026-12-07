-- AI작성: 알 수 없는 기존 단계가 있으면 구조 변경 전에 중단한다. mysql --force 사용 금지.
CREATE TEMPORARY TABLE stage_migration_guard (invalid_count BIGINT CHECK (invalid_count=0));
INSERT INTO stage_migration_guard SELECT COUNT(*) FROM episode_schedule WHERE BINARY stage NOT IN ('콘티','선화','채색','후보정','편집');
INSERT INTO stage_migration_guard SELECT COUNT(*) FROM team_episode_schedule WHERE BINARY stage NOT IN ('콘티','선화','채색','후보정','편집');
DROP TEMPORARY TABLE stage_migration_guard;
-- AI작성: 단계 복사 및 현재 상태 보존을 위한 수동 마이그레이션.
-- AI작성: 단계 복사 및 현재 상태 보존을 위한 수동 마이그레이션.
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
ALTER TABLE team_workspace ADD COLUMN stage_version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE episode_schedule ADD COLUMN current_stage_id BIGINT NULL, ADD COLUMN version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE team_episode_schedule ADD COLUMN current_stage_id BIGINT NULL, ADD COLUMN version BIGINT NOT NULL DEFAULT 0;
INSERT INTO workspace_stage (workspace_id,name,position) SELECT w.workspace_id,d.name,d.position FROM team_workspace w CROSS JOIN (SELECT '콘티' name, 0 position UNION ALL SELECT '선화',1 UNION ALL SELECT '채색',2 UNION ALL SELECT '후보정',3 UNION ALL SELECT '편집',4) d;
INSERT INTO personal_episode_stage (episode_id,name,position) SELECT e.episode_id,d.name,d.position FROM episode_schedule e CROSS JOIN (SELECT '콘티' name, 0 position UNION ALL SELECT '선화',1 UNION ALL SELECT '채색',2 UNION ALL SELECT '후보정',3 UNION ALL SELECT '편집',4) d;
-- AI작성: 단계 복사 및 현재 상태 보존을 위한 수동 마이그레이션.
UPDATE episode_schedule e JOIN personal_episode_stage s ON s.episode_id=e.episode_id AND BINARY s.name=BINARY e.stage SET e.current_stage_id=s.stage_id, e.updated_at=e.updated_at;
INSERT INTO team_episode_stage (episode_id,name,position) SELECT e.episode_id,d.name,d.position FROM team_episode_schedule e CROSS JOIN (SELECT '콘티' name, 0 position UNION ALL SELECT '선화',1 UNION ALL SELECT '채색',2 UNION ALL SELECT '후보정',3 UNION ALL SELECT '편집',4) d;
-- AI작성: 단계 복사 및 현재 상태 보존을 위한 수동 마이그레이션.
UPDATE team_episode_schedule e JOIN team_episode_stage s ON s.episode_id=e.episode_id AND BINARY s.name=BINARY e.stage SET e.current_stage_id=s.stage_id, e.updated_at=e.updated_at;
