<#macro emailLayout>
<!DOCTYPE html>
<html lang="${(locale.currentLanguageTag)!'fr'}">
<body style="margin:0;padding:24px;background:#f9f7f8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1b1120;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e5dde2;border-radius:12px;overflow:hidden;">
    <tr>
      <td style="background:#1b1120;padding:20px 24px;color:#ffffff;font-size:18px;font-weight:700;letter-spacing:-0.02em;">
        TicketFlow <span style="color:#f0a8cf;font-weight:500;font-size:13px;margin-left:8px;">Sécurité du compte</span>
      </td>
    </tr>
    <tr>
      <td style="padding:26px 24px;font-size:15px;line-height:1.55;color:#1b1120;">
        <#nested>
      </td>
    </tr>
    <tr>
      <td style="padding:16px 24px;background:#f9f7f8;border-top:1px solid #e5dde2;font-size:12px;color:#5d4f58;">
        © 2026 TicketFlow — Billetterie et contrôle d’accès. Si vous n’êtes pas à l’origine de cette demande, ignorez simplement cet e-mail.
      </td>
    </tr>
  </table>
</body>
</html>
</#macro>
