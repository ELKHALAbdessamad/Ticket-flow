[CmdletBinding()]
param([ValidatePattern('^[A-Za-z0-9_-]+$')][string]$AdminRealm = 'master',
      [switch]$LinkCustomerProfiles)

$ErrorActionPreference = 'Stop'
$base = 'http://127.0.0.1:8180'
$realm = "$base/admin/realms/ticketflow"
$customers = 'http://127.0.0.1:8080/api/v1/customers'

function Secret([string]$Prompt, [scriptblock]$Action) {
    $secret = Read-Host $Prompt -AsSecureString
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
    try { & $Action ([Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)) }
    finally {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
        $secret.Dispose()
    }
}

function Api($Method, $Uri, $Headers = @{}, $Body = $null, [switch]$Form, [switch]$AllowMissing) {
    $argsMap = @{ Method = $Method; Uri = $Uri; Headers = $Headers; TimeoutSec = 15;
                  ErrorAction = 'Stop'; Debug = $false; Verbose = $false }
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
        } else {
            Write-Warning "$name has a different email or is disabled. Identity and roles preserved."
        }

        $profile = $null
        if ($LinkCustomerProfiles -and $user.enabled -and $user.emailVerified -and
                $user.email -ceq $email -and $effective -contains $role) {
            if (!$businessHeaders.Count) {
                $businessHeaders.Authorization = Secret 'TicketFlow realm ADMIN access token' {
                    param($value)
                    if ([string]::IsNullOrWhiteSpace($value)) { throw 'Token required.' }
                    'Bearer ' + $value.Trim()
                }
            }
            $byEmail = $customers + '/by-email?email=' + [uri]::EscapeDataString($email)
            $profile = Api GET $byEmail $businessHeaders -AllowMissing
            if ($null -eq $profile) {
                Api POST $customers $businessHeaders @{
                    firstName = $name; lastName = 'TicketFlow Demo'; email = $email
                } | Out-Null
                $profile = Api GET $byEmail $businessHeaders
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
