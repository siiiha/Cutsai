package com.siha.cutsai.common.config;

import java.nio.file.Path;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.CacheControl;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class DictionaryResourceConfig implements WebMvcConfigurer {
    // AI작성: 운영 데이터 파일을 애플리케이션 빌드 산출물 바깥의 실행 디렉터리에서 제공한다.
    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        String directory = Path.of("data").toAbsolutePath().normalize().toUri().toString();
        registry.addResourceHandler("/dictionary.json", "/dictionary-*.json")
                .addResourceLocations(directory)
                .setCacheControl(CacheControl.noCache());
    }
}
