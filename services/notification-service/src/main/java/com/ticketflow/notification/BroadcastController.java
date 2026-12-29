package com.ticketflow.notification;

import jakarta.mail.internet.MimeMessage;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/notifications")
class BroadcastController {

    private final JavaMailSender mailSender;
    private final String fromAddress;
    private final String frontendUrl;

    BroadcastController(JavaMailSender mailSender,
                        @Value("${NOTIFICATION_FROM:notifications@ticketflow.test}") String fromAddress,
                        @Value("${FRONTEND_PUBLIC_URL:http://127.0.0.1:4200}") String frontendUrl) {
        this.mailSender = mailSender;
        this.fromAddress = fromAddress;
        this.frontendUrl = frontendUrl;
    }

    @PostMapping("/broadcast")
    public Map<String, Object> broadcast(@Valid @RequestBody BroadcastRequest req,
                                         @AuthenticationPrincipal Jwt jwt) {
        if (jwt == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        Map<String, Object> realm = jwt.getClaimAsMap("realm_access");
        boolean allowed = realm != null && realm.get("roles") instanceof Collection<?> roles
                && (roles.contains("ORGANIZER") || roles.contains("ADMIN"));
        if (!allowed) throw new ResponseStatusException(HttpStatus.FORBIDDEN);

        int sent = 0;
        int failed = 0;
        List<String> recipients = req.recipients() == null ? List.of() : req.recipients().stream()
                .filter(e -> e != null && e.contains("@"))
                .distinct()
                .limit(200)
                .toList();
        for (String to : recipients) {
            try {
                MimeMessage msg = mailSender.createMimeMessage();
                MimeMessageHelper helper = new MimeMessageHelper(msg, true, "UTF-8");
                helper.setFrom(fromAddress);
                helper.setTo(to);
                helper.setSubject("[TicketFlow] " + req.subject().trim());
                String safeMsg = escapeHtml(req.message().trim()).replace("\n", "<br/>");
                String safeTitle = escapeHtml(req.eventTitle().trim());
                String html = """
                        <div style="font-family:-apple-system,Segoe UI,Arial,sans-serif;max-width:560px;margin:0 auto;border:1px solid #e5dde2;border-radius:12px;overflow:hidden;background:#fff;">
                          <div style="background:#1b1120;color:#fff;padding:18px 22px;font-weight:700;font-size:17px;">
                            TicketFlow <span style="color:#f0a8cf;font-weight:500;font-size:13px;margin-left:8px;">Annonce organisateur</span>
                          </div>
                          <div style="padding:22px;color:#1b1120;line-height:1.55;">
                            <p style="margin:0 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:#861b5a;font-weight:700;">%s</p>
                            <h2 style="margin:0 0 14px;font-size:20px;">%s</h2>
                            <p style="margin:0 0 20px;font-size:15px;">%s</p>
                            <a href="%s/billets" style="display:inline-block;padding:10px 18px;border-radius:8px;background:#861b5a;color:#fff;text-decoration:none;font-weight:700;font-size:14px;">Voir mes billets</a>
                          </div>
                        </div>
                        """.formatted(safeTitle, escapeHtml(req.subject().trim()), safeMsg, frontendUrl);
                helper.setText(req.message().trim(), html);
                mailSender.send(msg);
                sent++;
            } catch (Exception ex) {
                failed++;
            }
        }
        return Map.of("sent", sent, "failed", failed, "total", recipients.size());
    }

    private static String escapeHtml(String input) {
        return input.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
    }

    public record BroadcastRequest(
            @NotBlank @Size(max = 180) String eventTitle,
            @NotBlank @Size(max = 180) String subject,
            @NotBlank @Size(max = 3000) String message,
            List<String> recipients) {}
}
