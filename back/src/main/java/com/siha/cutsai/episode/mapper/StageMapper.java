package com.siha.cutsai.episode.mapper;

import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/** AI작성: 서비스 내부의 고정 테이블명만 사용해 단계 데이터를 저장한다. */
@Mapper
public interface StageMapper {

    /** AI작성: 부모 ID에 속한 단계들을 순서대로 조회한다. */
    List<Stage> list(@Param("table") String table, @Param("ownerColumn") String column, @Param("ownerId") long id);

    /** AI작성: 권한 확인된 회차 ID 목록의 단계를 한 번에 조회한다. */
    List<EpisodeStage> listForEpisodes(@Param("table") String table, @Param("ids") List<Long> ids);

    /** AI작성: 일괄 조회 단계에 소속 회차 ID를 추가한다. */
    class EpisodeStage extends Stage {
        public long episodeId;
    }

    /** AI작성: 새 단계 ID를 생성해 복사본에 반환한다. */
    int insert(@Param("table") String table, @Param("ownerColumn") String column, @Param("ownerId") long id, @Param("stage") Stage stage);

    /** AI작성: 기존 단계의 ID를 유지하며 이름과 순서를 변경한다. */
    int update(@Param("table") String table, @Param("ownerColumn") String column, @Param("ownerId") long id, @Param("stage") Stage stage);

    /** AI작성: 부모 범위에 속한 단계만 삭제한다. */
    int delete(@Param("table") String table, @Param("ownerColumn") String column, @Param("ownerId") long id, @Param("stageId") long stageId);

    /** AI작성: 회차 부모를 잠그고 현재 ID와 최신 버전을 읽는다. */
    State lock(@Param("table") String table, @Param("id") long id);

    /** AI작성: 방 기본값 편집과 새 회차 복사를 직렬화한다. */
    State lockWorkspace(@Param("id") long id);

    /** AI작성: 현재 ID와 호환용 이름 캐시를 변경하고 버전을 증가시킨다. */
    int move(@Param("table") String table, @Param("id") long id, @Param("stageId") long stageId, @Param("name") String name);

    /** AI작성: 방 기본값의 편집 버전을 증가시킨다. */
    int bumpWorkspace(@Param("id") long id);

    /** AI작성: 단계 식별자와 이름 및 순서를 보관한다. */
    class Stage {
        public Long stageId;
        public String name;
        public int position;

        /** AI작성: MyBatis 조회용 기본 생성자다. */
        public Stage() {
        }

        /** AI작성: 신규 단계 또는 편집 항목을 생성한다. */
        public Stage(Long id, String name, int position) {
            this.stageId = id;
            this.name = name;
            this.position = position;
        }
    }

    /** AI작성: 잠근 부모 행의 현재 ID와 버전이다. */
    class State {
        public long version;
        public Long currentStageId;
    }
}
