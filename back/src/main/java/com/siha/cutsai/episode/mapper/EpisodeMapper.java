package com.siha.cutsai.episode.mapper;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/** AI작성: 회원 범위의 회차 일정에 접근한다. */
@Mapper
public interface EpisodeMapper {
    /** AI작성: 회원의 회차를 조회한다. */
    List<EpisodeRow> findAll(@Param("memberId") long memberId);
    /** AI작성: 본인 회차만 조회한다. */
    Optional<EpisodeRow> find(@Param("memberId") long memberId, @Param("id") long id);
    /** AI작성: 새 일정을 저장한다. */
    int insert(EpisodeRow row);
    /** AI작성: 본인 회차의 정보를 변경한다. */
    int update(@Param("memberId") long memberId, @Param("id") long id, @Param("label") String label, @Param("stage") String stage, @Param("dueDate") LocalDate dueDate);
    /** AI작성: 완료 여부를 변경한다. */
    int complete(@Param("memberId") long memberId, @Param("id") long id, @Param("completed") boolean completed);
    /** AI작성: 본인 회차를 삭제한다. */
    int delete(@Param("memberId") long memberId, @Param("id") long id);

    /** AI작성: 생성된 식별자를 전달받기 위한 회차 데이터다. */
    class EpisodeRow {
        public Long episodeId;
        public Long memberId;
        public String episodeLabel;
        public String stage;
        public LocalDate dueDate;
        public boolean completed;
        public Long currentStageId;
        public long version;
        public java.util.List<com.siha.cutsai.episode.mapper.StageMapper.Stage> stages;
    }
}
