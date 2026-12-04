-- AI작성: 개인 회차를 보존하면서 작업방과 구성원, 팀 회차를 별도로 관리한다.
CREATE TABLE team_workspace (
    workspace_id BIGINT NOT NULL AUTO_INCREMENT,
    owner_id BIGINT NOT NULL,
    name VARCHAR(50) NOT NULL,
    invite_token CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (workspace_id),
    UNIQUE KEY uk_workspace_invite_token (invite_token),
    CONSTRAINT fk_workspace_owner FOREIGN KEY (owner_id) REFERENCES member (member_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- AI작성: 같은 회원이 같은 작업방에 중복 참여하지 못하게 한다.
CREATE TABLE team_workspace_member (
    workspace_id BIGINT NOT NULL,
    member_id BIGINT NOT NULL,
    joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (workspace_id, member_id),
    CONSTRAINT fk_workspace_member_workspace FOREIGN KEY (workspace_id) REFERENCES team_workspace (workspace_id) ON DELETE CASCADE,
    CONSTRAINT fk_workspace_member_member FOREIGN KEY (member_id) REFERENCES member (member_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- AI작성: 회차명은 방 안에서만 중복을 제한하고 방 삭제 시 팀 회차도 삭제한다.
CREATE TABLE team_episode_schedule (
    episode_id BIGINT NOT NULL AUTO_INCREMENT,
    workspace_id BIGINT NOT NULL,
    episode_label VARCHAR(50) NOT NULL,
    stage VARCHAR(20) NOT NULL,
    due_date DATE NULL,
    completed_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (episode_id),
    UNIQUE KEY uk_team_episode_workspace_label (workspace_id, episode_label),
    CONSTRAINT fk_team_episode_workspace FOREIGN KEY (workspace_id) REFERENCES team_workspace (workspace_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
