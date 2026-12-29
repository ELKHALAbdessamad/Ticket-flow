[CmdletBinding()]
param([ValidatePattern('^[A-Za-z0-9_-]+$')][string]$AdminRealm = 'master',
      [switch]$LinkCustomerProfiles,
      [switch]$PublishDemoEvents,
      [switch]$RepairAdminDirectory)

$ErrorActionPreference = 'Stop'
$base = 'http://127.0.0.1:8180'
$realm = "$base/admin/realms/ticketflow"
$customers = 'http://127.0.0.1:8080/api/v1/customers'

function Secret([string]$Prompt, [scriptblock]$OnSecret) {
    $secret = Read-Host $Prompt -AsSecureString
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
    try { & $OnSecret ([Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)) }
    finally {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
        $secret.Dispose()
    }
}

function Api($Method, $Uri, $Headers = @{}, $Body = $null, [switch]$Form, [switch]$AllowMissing) {
    $argsMap = @{ Method = $Method; Uri = $Uri; Headers = $Headers; TimeoutSec = 15;
                  ErrorAction = 'Stop'; Debug = $false; Verbose = $false; MaximumRedirection = 0 }
    if ($null -ne $Body) {
        if ($Form) {
            $argsMap.ContentType = 'application/x-www-form-urlencoded'
            $argsMap.Body = $Body
        } else {
            $argsMap.ContentType = 'application/json'
            $argsMap.Body = ConvertTo-Json -InputObject $Body -Depth 8 -Compress
        }
    }
    try { $response = Invoke-RestMethod @argsMap; if ($null -ne $response) { $response | Write-Output } }
    catch {
        if ($_.Exception.Response) {
            $status = [int]$_.Exception.Response.StatusCode
            if ($AllowMissing -and $status -eq 404) { return }
            throw "HTTP $status on $Method $(([uri]$Uri).AbsolutePath)"
        }
        throw "Request failed on $Method $(([uri]$Uri).AbsolutePath)"
    }
}


function Get-BusinessToken([string]$Username, [string]$ExpectedSubject) {
    Add-Type -AssemblyName System.Net.Http
    $issuer = "$base/realms/ticketflow"
    $callback = [uri]'http://127.0.0.1:4200/compte'
    $clientId = 'ticketflow-frontend'
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    $hash = [Security.Cryptography.SHA256]::Create()
    try {
        $bytes = New-Object byte[] 32
        $rng.GetBytes($bytes)
        $verifier = [Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+','-').Replace('/','_')
        $challenge = [Convert]::ToBase64String($hash.ComputeHash([Text.Encoding]::ASCII.GetBytes($verifier))).TrimEnd('=').Replace('+','-').Replace('/','_')
        $rng.GetBytes($bytes)
        $state = [Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+','-').Replace('/','_')
    } finally {
        $rng.Dispose()
        $hash.Dispose()
    }

    $redirect = [uri]::EscapeDataString($callback.AbsoluteUri)
    $authorize = "$issuer/protocol/openid-connect/auth?client_id=$clientId&redirect_uri=$redirect&response_type=code&scope=openid&code_challenge_method=S256&code_challenge=$challenge&state=$state&prompt=login&login_hint=$([uri]::EscapeDataString($Username))"
    Write-Host "Sign in as $Username in the Keycloak browser window."
    $result = & node (Join-Path $PSScriptRoot 'ticketflow-oidc-login.cjs') $authorize
    if ($LASTEXITCODE -ne 0 -or !$result) { throw 'Browser sign-in did not finish.' }
    $parameters = ConvertFrom-Json -InputObject $result
    if ($parameters.state -cne $state -or $parameters.error -or
        [string]::IsNullOrWhiteSpace($parameters.code) -or
        ($parameters.iss -and $parameters.iss -cne $issuer)) {
        throw 'Keycloak returned an invalid authorization response.'
    }
    $access = (Api POST "$issuer/protocol/openid-connect/token" @{} @{
        client_id = $clientId; grant_type = 'authorization_code'; redirect_uri = $callback.AbsoluteUri
        code = $parameters.code; code_verifier = $verifier
    } -Form).access_token
    if ([string]::IsNullOrWhiteSpace($access)) { throw 'Keycloak did not issue an access token.' }
    $identity = Api GET "$issuer/protocol/openid-connect/userinfo" @{ Authorization = "Bearer $access" }
    if ($identity.preferred_username -cne $Username -or ($ExpectedSubject -and $identity.sub -cne $ExpectedSubject) -or !$identity.email_verified) {
        throw 'Keycloak did not authenticate the expected verified identity.'
    }
    $access
}


if ($PublishDemoEvents) {
    if ($LinkCustomerProfiles) { throw 'Run account linking and publication separately.' }
    $gateway = 'http://127.0.0.1:8080/api/v1'
    $organizers = @('organizer1.demo', 'organizer2.demo')
    $auth = @{}
    $eventsByOrganizer = @{}
    try {
        foreach ($organizer in $organizers) {
            $auth[$organizer] = @{ Authorization = "Bearer $(Get-BusinessToken -Username $organizer)" }
            $listing = Api GET "$gateway/events/organizer/me?size=100" $auth[$organizer]
            $events = @($listing.content | Where-Object {
                $_.title.StartsWith('[TF-DEMO] ') -and $_.description.StartsWith('Événement synthétique TicketFlow')
            } | Sort-Object id)
            if ($events.Count -ne 15) { throw "$organizer does not have exactly 15 seeded events in the response." }
            $eventsByOrganizer[$organizer] = $events
        }
        if (@($eventsByOrganizer[$organizers[0]].id | Where-Object { $_ -in $eventsByOrganizer[$organizers[1]].id }).Count) {
            throw 'Organizer event lists overlap.'
        }
        for ($i = 0; $i -lt $organizers.Count; $i++) {
            $organizer = $organizers[$i]
            $other = $organizers[1 - $i]
            $otherId = $eventsByOrganizer[$other][0].id
            $denied = $false
            try { Api GET "$gateway/management/events/$otherId" $auth[$organizer] | Out-Null }
            catch {
                if ($_.Exception.Message -notmatch '^HTTP (403|404) ') { throw }
                $denied = $true
            }
            if (!$denied) { throw "Organizer isolation failed for $organizer." }
            foreach ($event in @($eventsByOrganizer[$organizer] | Select-Object -First 2)) {
                if ($event.status -eq 'DRAFT') {
                    $published = Api PATCH "$gateway/events/$($event.id)/publish" $auth[$organizer]
                    if ($published.status -ne 'PUBLISHED') { throw "Event $($event.id) was not published." }
                } elseif ($event.status -ne 'PUBLISHED') {
                    throw "Event $($event.id) cannot be published from status $($event.status)."
                }
                $publicEvent = Api GET "$gateway/events/$($event.id)"
                if ($publicEvent.status -ne 'PUBLISHED' -or $publicEvent.id -ne $event.id -or
                    @(Compare-Object @('Normal', 'VIP', 'VVIP') @($publicEvent.ticketTiers.name)).Count) {
                    throw "Event $($event.id) is inconsistent in the public catalog."
                }
                [pscustomobject]@{ Organizer = $organizer; EventId = $event.id; Public = $true; Isolation = $true }
            }
        }
    } finally {
        foreach ($header in $auth.Values) { $header.Clear() }
        $auth.Clear()
    }
    return
}


$accounts = [ordered]@{
    'admin.demo' = 'ADMIN'
    'organizer1.demo' = 'ORGANIZER'
    'organizer2.demo' = 'ORGANIZER'
    'customer.demo' = 'CUSTOMER'
}
$login = Read-Host 'Keycloak administrator username'
$token = Secret 'Keycloak administrator password' {
    param($password)
    (Api POST "$base/realms/$AdminRealm/protocol/openid-connect/token" @{} @{
        client_id = 'admin-cli'; grant_type = 'password'; username = $login; password = $password
    } -Form).access_token
}
$headers = @{ Authorization = "Bearer $token" }
$businessHeaders = @{}
try {
    if ($RepairAdminDirectory) {
        $envPath = Join-Path (Split-Path $PSScriptRoot -Parent) '.env'
        git -C (Split-Path $PSScriptRoot -Parent) check-ignore -q -- .env
        if ($LASTEXITCODE -ne 0 -or !(Test-Path -LiteralPath $envPath)) {
            throw 'An existing Git-ignored .env file is required.'
        }

        $directoryClient = 'ticketflow-admin-directory'
        $marker = 'TicketFlow Event Service directory'
        $matches = @(Api GET "$realm/clients?clientId=$directoryClient" $headers)
        if (!$matches.Count) {
            Api POST "$realm/clients" $headers @{
                clientId = $directoryClient; description = $marker; enabled = $true
                protocol = 'openid-connect'; publicClient = $false; serviceAccountsEnabled = $true
                standardFlowEnabled = $false; implicitFlowEnabled = $false; directAccessGrantsEnabled = $false; fullScopeAllowed = $false
            } | Out-Null
            $matches = @(Api GET "$realm/clients?clientId=$directoryClient" $headers)
        }
        if ($matches.Count -ne 1 -or $matches[0].description -ne $marker -or
                !$matches[0].enabled -or $matches[0].publicClient -or !$matches[0].serviceAccountsEnabled) {
            throw 'Unexpected existing Keycloak directory client configuration.'
        }
        $client = $matches[0]
        $management = @(Api GET "$realm/clients?clientId=realm-management" $headers)
        if ($management.Count -ne 1) { throw 'Keycloak realm-management client unavailable.' }
        $managementId = $management[0].id
        $account = Api GET "$realm/clients/$($client.id)/service-account-user" $headers
        $mapping = "$realm/users/$($account.id)/role-mappings/clients/$managementId"
        $assigned = @(Api GET $mapping $headers | ForEach-Object { $_.name })
        $scopeMapping = "$realm/clients/$($client.id)/scope-mappings/clients/$managementId"
        $scoped = @(Api GET $scopeMapping $headers | ForEach-Object { $_.name })
        $scopes = @(Api GET "$realm/client-scopes" $headers)
        $defaults = @(Api GET "$realm/clients/$($client.id)/default-client-scopes" $headers)
        foreach ($scopeName in @('roles', 'kc-admin-api')) {
            $scope = @($scopes | Where-Object { $_.name -ceq $scopeName })
            if ($scope.Count -ne 1) { throw "Required Keycloak scope unavailable: $scopeName." }
            if ($scope[0].id -notin @($defaults | ForEach-Object { $_.id })) {
                Api PUT "$realm/clients/$($client.id)/default-client-scopes/$($scope[0].id)" $headers | Out-Null
            }
        }
        foreach ($role in @('query-users', 'view-users', 'manage-users')) {
            if ($assigned -notcontains $role -or $scoped -notcontains $role) {
                $representation = Api GET "$realm/clients/$managementId/roles/$role" $headers
                if ($assigned -notcontains $role) { Api POST $mapping $headers @($representation) | Out-Null }
                if ($scoped -notcontains $role) { Api POST $scopeMapping $headers @($representation) | Out-Null }
            }
        }

        $clientSecret = (Api GET "$realm/clients/$($client.id)/client-secret" $headers).value
        if ($clientSecret -notmatch '^[A-Za-z0-9_-]+$') { throw 'Invalid directory client secret format.' }
        $businessToken = (Api POST "$base/realms/ticketflow/protocol/openid-connect/token" @{} @{
            client_id = $directoryClient; client_secret = $clientSecret; grant_type = 'client_credentials'
        } -Form).access_token
        if ([string]::IsNullOrWhiteSpace($businessToken)) { throw 'Keycloak did not issue the service token.' }
        $segments = $businessToken.Split('.')
        if ($segments.Count -ne 3) { throw 'The service endpoint did not return a JWT.' }
        $encoded = $segments[1].Replace('-', '+').Replace('_', '/')
        $encoded = $encoded.PadRight($encoded.Length + (4 - $encoded.Length % 4) % 4, '=')
        $claims = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($encoded)) | ConvertFrom-Json
        $hasDirectoryRole = @($claims.resource_access.'realm-management'.roles) -contains 'view-users'
        $expectedIssuer = "$base/realms/ticketflow"
        if ($claims.iss -ne $expectedIssuer -or !$hasDirectoryRole) {
            throw "Unexpected service JWT claims. ISS match=$($claims.iss -eq $expectedIssuer), view-users=$hasDirectoryRole."
        }
        if ($realm -cnotin @($claims.aud) -or 'kc-admin-api' -cnotin ($claims.scope -split ' ')) {
            throw 'The service JWT is missing the required Keycloak Admin API audience or scope.'
        }
        $businessHeaders.Authorization = "Bearer $businessToken"
        $count = Api GET "$realm/users/count" $businessHeaders
        Api GET "$realm/users?max=1" $businessHeaders | Out-Null

        $settings = [IO.File]::ReadAllText($envPath)
        $settings = [regex]::Replace($settings, '(?m)^[ \t]*(?:export[ \t]+)?KEYCLOAK_ROLES_CLIENT_(?:ID|SECRET)[ \t]*=.*\r?\n?', '')
        $settings = $settings.TrimEnd([char]13, [char]10) + [Environment]::NewLine +
            "KEYCLOAK_ROLES_CLIENT_ID=$directoryClient" + [Environment]::NewLine +
            "KEYCLOAK_ROLES_CLIENT_SECRET=$clientSecret" + [Environment]::NewLine
        [IO.File]::WriteAllText($envPath, $settings, [Text.UTF8Encoding]::new($false))
        $clientSecret = $null
        $businessToken = $null
        $settings = $null
        docker compose -f (Join-Path (Split-Path $PSScriptRoot -Parent) 'compose.yaml') up -d --no-deps --wait --wait-timeout 150 event-service
        if ($LASTEXITCODE -ne 0) { throw 'Event Service restart failed.' }
        Write-Output "Keycloak directory verified ($count accounts)."
        return
    }


    $roles = @{}
    foreach ($role in @('ADMIN', 'ORGANIZER', 'CUSTOMER')) {
        $roles[$role] = Api GET "$realm/roles/$role" $headers
    }
    foreach ($name in $accounts.Keys) {
        $role = $accounts[$name]
        $email = "$name@ticketflow.example"
        $lookup = "$realm/users?exact=true&username=$name"
        $users = @(Api GET $lookup $headers)
        if (!$users.Count) {
            if (@(Api GET "$realm/users?exact=true&email=$email" $headers).Count) {
                Write-Warning "$name skipped: email already assigned."
                continue
            }
            Secret "New password for $name" {
                param($password)
                if ([string]::IsNullOrWhiteSpace($password)) { throw 'A nonempty password is required.' }
                Api POST "$realm/users" $headers @{
                    username = $name; enabled = $true; emailVerified = $true; email = $email
                    firstName = $name; lastName = 'TicketFlow Demo'
                    credentials = @(@{ type = 'password'; value = $password; temporary = $false })
                } | Out-Null
            }
            $users = @(Api GET $lookup $headers)
        }
        if ($users.Count -ne 1) { Write-Warning "$name skipped: ambiguous account."; continue }
        $user = $users[0]
        $userUri = "$realm/users/$($user.id)"
        $roleUri = "$userUri/role-mappings/realm"
        $effective = @(Api GET "$roleUri/composite" $headers | ForEach-Object { $_.name })
        if ($user.email -ceq $email -and $user.enabled) {
            if (!$user.emailVerified) {
                Api PUT $userUri $headers @{ emailVerified = $true } | Out-Null
                $user = Api GET $userUri $headers
            }
            if ($user.emailVerified -and $effective -notcontains $role) {
                Api POST $roleUri $headers @($roles[$role]) | Out-Null
                $effective = @(Api GET "$roleUri/composite" $headers | ForEach-Object { $_.name })
            }
        } elseif (!$user.enabled) {
            Write-Warning "$name is disabled. Identity and roles preserved."
        }

        $profile = $null
        if ($LinkCustomerProfiles -and $user.enabled -and $user.emailVerified -and
                ![string]::IsNullOrWhiteSpace([string]$user.email) -and $effective -contains $role) {
            $profileEmail = [string]$user.email
            $encodedEmail = [uri]::EscapeDataString($profileEmail)
            $emailOwners = @(Api GET "$realm/users?exact=true&email=$encodedEmail" $headers)
            if ($emailOwners.Count -ne 1 -or $emailOwners[0].id -ne $user.id) {
                Write-Warning "$name skipped: the verified email is not uniquely assigned to this account."
            } else {
                if (!$businessHeaders.Count) {
                    $admin = @(Api GET "$realm/users?exact=true&username=admin.demo" $headers)
                    if ($admin.Count -ne 1 -or !$admin[0].enabled -or !$admin[0].emailVerified) {
                        throw 'A unique, active and verified admin.demo account is required.'
                    }
                    $adminRoles = @(Api GET "$realm/users/$($admin[0].id)/role-mappings/realm/composite" $headers | ForEach-Object { $_.name })
                    if ($adminRoles -notcontains 'ADMIN') { throw 'admin.demo must hold the ADMIN role.' }
                    $businessHeaders.Authorization = "Bearer $(Get-BusinessToken -Username admin.demo -ExpectedSubject $admin[0].id)"
                }
                $byEmail = $customers + '/by-email?email=' + $encodedEmail
                $profile = Api GET $byEmail $businessHeaders -AllowMissing
                if ($null -eq $profile) {
                    try {
                        Api POST $customers $businessHeaders @{
                            firstName = $name; lastName = 'TicketFlow Demo'; email = $profileEmail
                        } | Out-Null
                    } catch {
                        if ($_.Exception.Message -ne 'HTTP 409 on POST /api/v1/customers') { throw }
                    }
                    $profile = Api GET $byEmail $businessHeaders
                }
                if ($profile.id -le 0 -or $profile.email -ine $profileEmail) {
                    throw "Customer Service returned an inconsistent profile for $name."
                }
            }
        }
        [pscustomobject]@{
            Username = $name; Enabled = [bool]$user.enabled
            EmailVerified = [bool]$user.emailVerified
            ExpectedRole = $role; RolePresent = ($effective -contains $role)
            CustomerId = if ($profile) { $profile.id } else { $null }
            CustomerActive = if ($profile) { $profile.active } else { $null }
            Login = 'OIDC via http://127.0.0.1:4200'
        }
    }
} finally {
    $headers.Clear()
    $businessHeaders.Clear()
    $token = $null
}
