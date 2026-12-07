package com.siha.cutsai.soundeffect.dto;

import com.siha.cutsai.soundeffect.mapper.SoundEffectMapper.AdminRow;
import java.util.List;

/** AI작성: 관리자 효과음 목록의 항목 응답이다. */
public record AdminItem(AdminRow item, List<String> tags) {
}
