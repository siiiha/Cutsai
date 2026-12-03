package com.siha.cutsai.common;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Locale;
import java.util.Set;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.MemoryCacheImageInputStream;
import org.springframework.web.multipart.MultipartFile;

/** AI작성: 기능별 제한을 적용하여 실제 이미지의 형식과 크기를 검증한다. */
public final class ImageValidator {
    private ImageValidator() {}

    /** AI작성: 이미지 전체를 디코딩하고 검증된 형식과 원본 바이트를 반환한다. */
    public static ValidatedImage validate(MultipartFile file, long maxBytes, long maxPixels,
                                          Set<String> formats, boolean matchContentType) throws IOException {
        if (file == null || file.isEmpty() || file.getSize() > maxBytes) throw new IOException("Invalid file size");
        byte[] bytes = file.getBytes();
        try (var input = new MemoryCacheImageInputStream(new ByteArrayInputStream(bytes))) {
            var readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) throw new IOException("Unrecognized image");
            ImageReader reader = readers.next();
            try {
                reader.setInput(input, true, true);
                String format = reader.getFormatName().toLowerCase(Locale.ROOT);
                String mediaType = switch (format) {
                    case "png" -> "image/png";
                    case "jpeg" -> "image/jpeg";
                    default -> throw new IOException("Unsupported image format");
                };
                long pixels = (long) reader.getWidth(0) * reader.getHeight(0);
                if (!formats.contains(format) || pixels < 1 || pixels > maxPixels
                        || (matchContentType && !mediaType.equals(file.getContentType()))) throw new IOException("Invalid image");
                reader.addIIOReadWarningListener((source, warning) -> { throw new IllegalArgumentException(warning); });
                if (reader.read(0) == null) throw new IOException("Unreadable image");
                return new ValidatedImage(mediaType, bytes);
            } finally { reader.dispose(); }
        } catch (RuntimeException ex) { throw new IOException("Invalid image", ex); }
    }

    /** AI작성: 검증한 이미지 형식과 파일 내용을 보관한다. */
    public record ValidatedImage(String mediaType, byte[] content) {}
}
