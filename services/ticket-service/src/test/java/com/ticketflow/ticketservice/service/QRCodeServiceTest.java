package com.ticketflow.ticketservice.service;

import com.google.zxing.BinaryBitmap;
import com.google.zxing.client.j2se.BufferedImageLuminanceSource;
import com.google.zxing.common.HybridBinarizer;
import com.google.zxing.qrcode.QRCodeReader;
import java.io.ByteArrayInputStream;
import java.util.Base64;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class QRCodeServiceTest {

    private final QRCodeService qrCodeService = new QRCodeService();

    @Test
    @DisplayName("Should generate QR code successfully")
    void shouldGenerateQRCodeSuccessfully() throws Exception {
        // Given
        String data = "TICKET:TKT-123|EVENT:456|CUSTOMER:789|BOOKING:1";

        // When
        String qrCode = qrCodeService.generateQRCode(data);

        // Then
        assertThat(qrCode).isNotNull();
        assertThat(qrCode).isNotEmpty();
        assertThat(qrCode).startsWith("data:image/png;base64,");
        byte[] png = Base64.getDecoder().decode(qrCode.substring(qrCode.indexOf(',') + 1));
        var image = ImageIO.read(new ByteArrayInputStream(png));
        var bitmap = new BinaryBitmap(new HybridBinarizer(new BufferedImageLuminanceSource(image)));
        assertThat(new QRCodeReader().decode(bitmap).getText()).isEqualTo(data);
    }

    @Test
    @DisplayName("Should handle empty data by throwing exception")
    void shouldHandleEmptyData() {
        // Given
        String data = "";

        // When / Then
        assertThatThrownBy(() -> qrCodeService.generateQRCode(data))
                .isInstanceOf(RuntimeException.class);
    }

    @Test
    @DisplayName("Should handle null data")
    void shouldHandleNullData() {
        // When / Then
        assertThatThrownBy(() -> qrCodeService.generateQRCode(null))
                .isInstanceOf(RuntimeException.class);
    }

    @Test
    @DisplayName("Should generate different QR codes for different data")
    void shouldGenerateDifferentQRCodesForDifferentData() {
        // Given
        String data1 = "TICKET:TKT-123|EVENT:456|CUSTOMER:789|BOOKING:1";
        String data2 = "TICKET:TKT-456|EVENT:789|CUSTOMER:123|BOOKING:2";

        // When
        String qrCode1 = qrCodeService.generateQRCode(data1);
        String qrCode2 = qrCodeService.generateQRCode(data2);

        // Then
        assertThat(qrCode1).isNotEqualTo(qrCode2);
    }
}
