<#macro registrationLayout bodyClass="" displayInfo=false displayMessage=true displayRequiredFields=false>
<!DOCTYPE html>
<html lang="${(locale.currentLanguageTag)!'fr'}"<#if realm.internationalizationEnabled> dir="${(locale.rtl)?then('rtl','ltr')}"</#if>>
<head>
  <meta charset="utf-8">
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex, nofollow" />
  <title>${msg("loginTitle",(realm.displayName!''))}</title>
  <link rel="icon" type="image/svg+xml" href="${url.resourcesPath}/img/ticketflow-logo.svg" />
  <#if properties.styles?has_content>
    <#list properties.styles?split(' ') as style>
      <link href="${url.resourcesPath}/${style}" rel="stylesheet" />
    </#list>
  </#if>
  <#if properties.scripts?has_content>
    <#list properties.scripts?split(' ') as script>
      <script src="${url.resourcesPath}/${script}" type="text/javascript"></script>
    </#list>
  </#if>
</head>
<body class="tf-auth-body ${bodyClass}">
  <header class="tf-auth-topbar">
    <div class="tf-auth-topbar-inner">
      <a class="tf-brand" href="${(client.baseUrl)!'http://127.0.0.1:4200/'}" aria-label="TicketFlow, accueil">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M3 8.2A2.2 2.2 0 0 1 5.2 6h13.6A2.2 2.2 0 0 1 21 8.2v1.6a2.2 2.2 0 0 0 0 4.4v1.6A2.2 2.2 0 0 1 18.8 18H5.2A2.2 2.2 0 0 1 3 15.8v-1.6a2.2 2.2 0 0 0 0-4.4V8.2Z" stroke="#ffffff" stroke-width="1.9" stroke-linejoin="round"/>
          <path d="M9.5 6.8v10.4" stroke="#f0a8cf" stroke-width="1.5" stroke-dasharray="2 1.8" stroke-linecap="round"/>
          <path d="M12.8 10.2h4.6M12.8 13.8h3" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"/>
        </svg>
        <span>TicketFlow</span>
      </a>
      <div class="tf-topbar-right">
        <a class="tf-back-link" href="http://127.0.0.1:4200/evenements">← Catalogue</a>
        <#if realm.internationalizationEnabled && locale.supported?size gt 1>
          <#assign currentTag = (locale.currentLanguageTag!'fr')?upper_case>
          <div class="tf-lang-dd" id="tf-lang-dd">
            <button type="button" class="tf-lang-pill" id="tf-lang-btn" aria-expanded="false" aria-haspopup="menu">
              <#if currentTag?starts_with('FR')>
                <svg class="tf-flag" viewBox="0 0 24 16" aria-hidden="true"><rect width="8" height="16" fill="#002395"/><rect x="8" width="8" height="16" fill="#FFFFFF"/><rect x="16" width="8" height="16" fill="#ED2939"/></svg>
                <span>FR</span>
              <#else>
                <svg class="tf-flag" viewBox="0 0 24 16" aria-hidden="true"><rect width="24" height="16" fill="#012169"/><path d="M0 0 L24 16 M24 0 L0 16" stroke="#FFFFFF" stroke-width="3"/><path d="M0 0 L24 16 M24 0 L0 16" stroke="#C8102E" stroke-width="1.5"/><path d="M12 0 V16 M0 8 H24" stroke="#FFFFFF" stroke-width="4.5"/><path d="M12 0 V16 M0 8 H24" stroke="#C8102E" stroke-width="2.5"/></svg>
                <span>EN</span>
              </#if>
              <svg class="tf-lang-chev" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
            </button>
            <div class="tf-lang-menu" id="tf-lang-menu" role="menu" hidden>
              <#list locale.supported as l>
                <#assign langTag = l.languageTag?upper_case>
                <a class="tf-lang-opt<#if l.label == locale.current> is-active</#if>" role="menuitem" href="${l.url}">
                  <#if langTag?starts_with('FR')>
                    <svg class="tf-flag" viewBox="0 0 24 16" aria-hidden="true"><rect width="8" height="16" fill="#002395"/><rect x="8" width="8" height="16" fill="#FFFFFF"/><rect x="16" width="8" height="16" fill="#ED2939"/></svg>
                    <span>Français</span>
                  <#else>
                    <svg class="tf-flag" viewBox="0 0 24 16" aria-hidden="true"><rect width="24" height="16" fill="#012169"/><path d="M0 0 L24 16 M24 0 L0 16" stroke="#FFFFFF" stroke-width="3"/><path d="M0 0 L24 16 M24 0 L0 16" stroke="#C8102E" stroke-width="1.5"/><path d="M12 0 V16 M0 8 H24" stroke="#FFFFFF" stroke-width="4.5"/><path d="M12 0 V16 M0 8 H24" stroke="#C8102E" stroke-width="2.5"/></svg>
                    <span>English</span>
                  </#if>
                  <#if l.label == locale.current><span class="tf-lang-check">✓</span></#if>
                </a>
              </#list>
            </div>
          </div>
        </#if>
      </div>
    </div>
  </header>

  <main class="tf-auth-main">
    <div class="tf-auth-shell">
      <aside class="tf-auth-aside" aria-hidden="true">
        <div class="tf-aside-eyebrow">BILLETTERIE &amp; CONTRÔLE D’ACCÈS</div>
        <h2 class="tf-aside-title">Votre prochaine scène commence ici.</h2>
        <p class="tf-aside-copy">
          Réservez vos concerts, festivals et spectacles en quelques secondes. Recevez vos billets PDF sécurisés avec QR code unique et profitez d’une entrée fluide.
        </p>
        <ul class="tf-aside-points">
          <li>
            <span class="tf-point-dot"></span>
            <span>Billets PDF officiels et passes de groupe</span>
          </li>
          <li>
            <span class="tf-point-dot"></span>
            <span>Rappels automatiques J-1 &amp; H-2 par e-mail</span>
          </li>
          <li>
            <span class="tf-point-dot"></span>
            <span>Authentification sécurisée OAuth2 / PKCE</span>
          </li>
        </ul>
        <div class="tf-aside-ticket-deco">
          <div class="tf-ticket-stub">
            <span class="tf-stub-label">ACCÈS OFFICIEL</span>
            <strong>TicketFlow Pass</strong>
          </div>
          <div class="tf-ticket-perf"></div>
          <div class="tf-ticket-code">QR · PKCE · 2026</div>
        </div>
      </aside>

      <section class="tf-auth-card" aria-live="polite">
        <div class="tf-card-head">
          <#if !(auth?has_content && auth.showUsername() && !auth.showResetCredentials())>
            <h1 id="kc-page-title" class="tf-card-title"><#nested "header"></h1>
          <#else>
            <h1 id="kc-page-title" class="tf-card-title"><#nested "header"></h1>
            <div id="kc-username" class="tf-attempted-user">
              <span>${auth.attemptedUsername}</span>
              <a id="reset-login" href="${url.loginRestartFlowUrl}" aria-label="${msg('restartLoginTooltip')}">
                ${msg("doRestart")}
              </a>
            </div>
          </#if>
          <#if displayRequiredFields>
            <p class="tf-required-note"><span class="required">*</span> ${msg("requiredFields")}</p>
          </#if>
        </div>

        <#if displayMessage && message?has_content && (message.type != 'warning' || !isAppInitiatedAction??)>
          <div class="tf-alert tf-alert-${message.type}" role="alert">
            <span>${kcSanitize(message.summary)?no_esc}</span>
          </div>
        </#if>

        <div class="tf-card-body">
          <#nested "form">
        </div>

        <#if auth?has_content && auth.showTryAnotherWayLink()>
          <form id="kc-select-try-another-way-form" action="${url.loginAction}" method="post">
            <input type="hidden" name="tryAnotherWay" value="on"/>
            <button type="submit" class="tf-link-btn">${msg("doTryAnotherWay")}</button>
          </form>
        </#if>

        <#nested "socialProviders">

        <#if displayInfo>
          <div id="kc-info" class="tf-card-info">
            <#nested "info">
          </div>
        </#if>
      </section>
    </div>
  </main>

  <footer class="tf-auth-footer">
    <div class="tf-auth-footer-inner">
      <span>© 2026 TicketFlow — Billetterie et contrôle d’accès.</span>
      <nav aria-label="Liens utiles">
        <a href="http://127.0.0.1:4200/a-propos">À propos</a>
        <a href="http://127.0.0.1:4200/confidentialite">Confidentialité</a>
        <a href="http://127.0.0.1:4200/conditions">Conditions</a>
        <a href="http://127.0.0.1:4200/contact">Contact</a>
      </nav>
    </div>
  </footer>

  <script>
    document.addEventListener('DOMContentLoaded', function () {
      var langBtn = document.getElementById('tf-lang-btn');
      var langMenu = document.getElementById('tf-lang-menu');
      if (langBtn && langMenu) {
        langBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          var open = langMenu.hasAttribute('hidden');
          if (open) langMenu.removeAttribute('hidden'); else langMenu.setAttribute('hidden', '');
          langBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        });
        document.addEventListener('click', function () {
          langMenu.setAttribute('hidden', '');
          langBtn.setAttribute('aria-expanded', 'false');
        });
      }
      document.querySelectorAll('input[type="password"]').forEach(function (input) {
        if (input.dataset.tfToggle) return;
        input.dataset.tfToggle = '1';
        var wrap = document.createElement('div');
        wrap.className = 'tf-pw-wrap';
        input.parentNode.insertBefore(wrap, input);
        wrap.appendChild(input);
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tf-pw-toggle';
        btn.setAttribute('aria-label', 'Afficher ou masquer le mot de passe');
        btn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
        btn.addEventListener('click', function () {
          var show = input.type === 'password';
          input.type = show ? 'text' : 'password';
          btn.setAttribute('aria-pressed', show ? 'true' : 'false');
        });
        wrap.appendChild(btn);
      });
    });
  </script>
</body>
</html>
</#macro>
