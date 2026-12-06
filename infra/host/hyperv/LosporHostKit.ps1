<#
  What New-LosporHospitalVm.ps1 writes onto the seed disk: the autoinstall seed
  with this VM's one-time password, the SSH key, the disk passphrase and the
  LOSPOR installer filled in.

  Kept apart from the kit because none of it needs Hyper-V or an elevated
  shell, so scripts/host-kit.test.mjs runs it on any machine with PowerShell.

  Dot-sourced by New-LosporHospitalVm.ps1; it defines functions and runs nothing.
#>

$LosporCryptAlphabet = "./0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"

function Get-LosporRandomText([string] $Alphabet, [int] $Length) {
  # Rejection sampling, so every character is equally likely.
  $random = New-Object System.Security.Cryptography.RNGCryptoServiceProvider
  try {
    $limit = 256 - (256 % $Alphabet.Length)
    $byte = New-Object byte[] 1
    $text = New-Object System.Text.StringBuilder
    while ($text.Length -lt $Length) {
      $random.GetBytes($byte)
      if ($byte[0] -lt $limit) { [void] $text.Append($Alphabet[$byte[0] % $Alphabet.Length]) }
    }
    return $text.ToString()
  } finally { $random.Dispose() }
}

<#
  A password typed once at the Hyper-V console: lowercase letters and digits
  that look unlike each other and sit where the US keyboard layout puts them,
  in four groups of five (about 99 bits).
#>
function New-LosporOneTimePassword {
  $text = Get-LosporRandomText "abcdefghjkmnpqrstuvwxyz23456789" 20
  return "$($text.Substring(0, 5))-$($text.Substring(5, 5))-$($text.Substring(10, 5))-$($text.Substring(15, 5))"
}

<#
  Ubuntu's installer takes the password as a SHA-512 crypt hash ($6$), and
  Windows PowerShell 5.1 has no crypt, so the scheme is written out as its
  specification describes it (Ulrich Drepper, "Unix crypt using SHA-256 and
  SHA-512", default 5000 rounds), and tested against the specification's own
  vector and OpenSSL.
#>
function ConvertTo-LosporSha512Crypt([string] $Password, [string] $Salt) {
  if (-not $Salt) { $Salt = Get-LosporRandomText $LosporCryptAlphabet 16 }
  if ($Salt.Length -gt 16) { $Salt = $Salt.Substring(0, 16) }
  $utf8 = New-Object System.Text.UTF8Encoding($false)
  $p = $utf8.GetBytes($Password)
  $s = $utf8.GetBytes($Salt)

  $digest = {
    param([byte[][]] $Parts)
    $sha = [System.Security.Cryptography.SHA512]::Create()
    try {
      foreach ($part in $Parts) { [void] $sha.TransformBlock($part, 0, $part.Length, $null, 0) }
      [void] $sha.TransformFinalBlock((New-Object byte[] 0), 0, 0)
      return ,$sha.Hash
    } finally { $sha.Dispose() }
  }
  # The first $Length bytes of $Source repeated.
  $repeatTo = {
    param([byte[]] $Source, [int] $Length)
    $out = New-Object byte[] $Length
    for ($i = 0; $i -lt $Length; $i++) { $out[$i] = $Source[$i % $Source.Length] }
    return ,$out
  }

  $b = & $digest @($p, $s, $p)
  $parts = New-Object System.Collections.Generic.List[byte[]]
  $parts.Add($p); $parts.Add($s)
  if ($p.Length -gt 0) { $parts.Add((& $repeatTo $b $p.Length)) }
  for ($n = $p.Length; $n -gt 0; $n = $n -shr 1) {
    if ($n -band 1) { $parts.Add($b) } else { $parts.Add($p) }
  }
  $a = & $digest $parts.ToArray()

  $dpParts = New-Object System.Collections.Generic.List[byte[]]
  for ($i = 0; $i -lt $p.Length; $i++) { $dpParts.Add($p) }
  $dp = & $digest $dpParts.ToArray()
  $pBytes = if ($p.Length -gt 0) { & $repeatTo $dp $p.Length } else { New-Object byte[] 0 }

  $dsParts = New-Object System.Collections.Generic.List[byte[]]
  for ($i = 0; $i -lt (16 + $a[0]); $i++) { $dsParts.Add($s) }
  $ds = & $digest $dsParts.ToArray()
  $sBytes = & $repeatTo $ds $s.Length

  $sha = [System.Security.Cryptography.SHA512]::Create()
  try {
    $empty = New-Object byte[] 0
    for ($round = 0; $round -lt 5000; $round++) {
      $odd = ($round % 2) -eq 1
      $first = if ($odd) { $pBytes } else { $a }
      [void] $sha.TransformBlock($first, 0, $first.Length, $null, 0)
      if ($round % 3 -ne 0) { [void] $sha.TransformBlock($sBytes, 0, $sBytes.Length, $null, 0) }
      if ($round % 7 -ne 0) { [void] $sha.TransformBlock($pBytes, 0, $pBytes.Length, $null, 0) }
      $last = if ($odd) { $a } else { $pBytes }
      [void] $sha.TransformBlock($last, 0, $last.Length, $null, 0)
      [void] $sha.TransformFinalBlock($empty, 0, 0)
      $a = $sha.Hash
      $sha.Initialize()
    }
  } finally { $sha.Dispose() }

  $order = @(0,21,42, 22,43,1, 44,2,23, 3,24,45, 25,46,4, 47,5,26, 6,27,48, 28,49,7, 50,8,29, 9,30,51,
    31,52,10, 53,11,32, 12,33,54, 34,55,13, 56,14,35, 15,36,57, 37,58,16, 59,17,38, 18,39,60, 40,61,19, 62,20,41)
  $encoded = New-Object System.Text.StringBuilder
  for ($i = 0; $i -lt $order.Length; $i += 3) {
    $w = ([int] $a[$order[$i]] -shl 16) -bor ([int] $a[$order[$i + 1]] -shl 8) -bor [int] $a[$order[$i + 2]]
    for ($c = 0; $c -lt 4; $c++) { [void] $encoded.Append($LosporCryptAlphabet[$w -band 63]); $w = $w -shr 6 }
  }
  $w = [int] $a[63]
  for ($c = 0; $c -lt 2; $c++) { [void] $encoded.Append($LosporCryptAlphabet[$w -band 63]); $w = $w -shr 6 }
  return "`$6`$$Salt`$$($encoded.ToString())"
}

<#
  The seed with everything specific to this VM filled in. Each part is filled
  only where the seed has its place, and the result says which were, so a
  seed edited by hand is reported rather than silently left incomplete.
#>
function ConvertTo-LosporSeed {
  param(
    [Parameter(Mandatory = $true)] [string] $Seed,
    [Parameter(Mandatory = $true)] [string] $Bootstrap,
    [Parameter(Mandatory = $true)] [string] $PasswordHash,
    [string] $AuthorizedKey,
    [string] $DiskPassphrase,
    # lospor-firstboot.sh: given, the server installs LOSPOR at first boot from
    # the answers the wizard put on the seed disk.
    [string] $Firstboot,
    # The console password was chosen by a person, so it is not expired.
    [switch] $ChosenPassword,
    # The hospital's proxy (1.11.1): Ubuntu's installer and the installed
    # server reach the internet through it; $Direct (the appliance's own names)
    # never does.
    [string] $Proxy,
    [string[]] $Direct,
    # IP mode (1.12.0): the server gets this fixed address instead of asking
    # DHCP, so no DNS name or reservation is needed to reach it.
    [string] $StaticAddress,
    [int] $PrefixLength,
    [string] $Gateway,
    [string[]] $DnsServers
  )
  # cloud-init needs LF, and a checkout on Windows may have CRLF, which sh on
  # Ubuntu cannot run either.
  $text = $Seed -replace "`r`n", "`n"
  $bootstrapBytes = (New-Object System.Text.UTF8Encoding($false)).GetBytes(($Bootstrap -replace "`r`n", "`n"))

  # The installer, written onto the new system and checked there against the
  # SHA-256 of the copy the kit read.
  $sha256 = [System.Security.Cryptography.SHA256]::Create()
  try { $bootstrapSha = -join ($sha256.ComputeHash($bootstrapBytes) | ForEach-Object { $_.ToString("x2") }) } finally { $sha256.Dispose() }
  $target = "/target/usr/local/lib/lospor/losporctl-install.sh"
  $command = "    - |`n      set -e`n      install -d -m 0755 /target/usr/local/lib/lospor`n" +
    "      printf '%s' '$([Convert]::ToBase64String($bootstrapBytes))' | base64 -d > $target`n" +
    "      printf '%s  %s\n' '$bootstrapSha' $target | sha256sum -c --quiet -`n" +
    "      chmod 0755 $target`n"
  $marker = "    # lospor-kit: bootstrap`n"
  $carriesBootstrap = $text.Contains($marker)
  if ($carriesBootstrap) { $text = $text.Replace($marker, $command) }

  $placeholder = 'password: "LOSPOR_PASSWORD_HASH"'
  $setsPassword = $text.Contains($placeholder)
  if ($setsPassword) { $text = $text.Replace($placeholder, "password: `"$PasswordHash`"") }

  if ($AuthorizedKey) {
    $text = $text.Replace("    authorized-keys: []", "    authorized-keys:`n      - `"$AuthorizedKey`"")
    # An expired password would refuse the key until someone had used the console.
    $text = $text.Replace("    - curtin in-target -- chage -d 0 lospor # lospor-kit: expire`n", "")
  }
  if ($DiskPassphrase) {
    $text = $text.Replace("    layout:`n      name: lvm`n      sizing-policy: all",
      "    layout:`n      name: lvm`n      sizing-policy: all`n      password: `"$DiskPassphrase`"")
  }
  if ($ChosenPassword) {
    $text = $text.Replace("    - curtin in-target -- chage -d 0 lospor # lospor-kit: expire`n", "")
  }

  $carriesNetwork = $false
  if ($StaticAddress) {
    if (-not (Test-LosporIpv4 $StaticAddress) -or -not (Test-LosporIpv4 $Gateway) -or $PrefixLength -lt 8 -or $PrefixLength -gt 30 `
        -or @($DnsServers | Where-Object { -not (Test-LosporIpv4 $_) }).Count -gt 0 -or @($DnsServers).Count -eq 0) {
      throw "The fixed address needs an IPv4 address, a prefix from 8 to 30, an IPv4 gateway and at least one IPv4 DNS server."
    }
    # Autoinstall's own network section is netplan: it is used while Ubuntu
    # installs and stays on the installed server.
    $dnsLines = (@($DnsServers) | ForEach-Object { "            - `"$_`"" }) -join "`n"
    $network = "  network:`n    version: 2`n    ethernets:`n      lospor0:`n        match:`n          name: `"e*`"`n" +
      "        dhcp4: false`n        dhcp6: false`n        addresses:`n          - `"$StaticAddress/$PrefixLength`"`n" +
      "        routes:`n          - to: default`n            via: `"$Gateway`"`n" +
      "        nameservers:`n          addresses:`n$dnsLines`n"
    $version = "autoinstall:`n  version: 1`n"
    if ($text.Contains($version) -and -not $text.Contains("`n  network:`n")) {
      $text = $text.Replace($version, "$version$network")
      $carriesNetwork = $true
    }
  }

  $proxyMarker = "    # lospor-kit: proxy`n"
  $carriesProxy = $false
  if ($Proxy) {
    if (-not (Test-LosporProxy $Proxy)) { throw "The proxy must look like http://proxy.hospital.bg:8080, without a user name or password." }
    $version = "autoinstall:`n  version: 1`n"
    if ($text.Contains($version) -and $text.Contains($proxyMarker)) {
      $text = $text.Replace($version, "$($version)  proxy: $($Proxy.TrimEnd('/'))`n")
      $text = $text.Replace($proxyMarker, (ConvertTo-LosporProxyCommand $Proxy $Direct))
      $carriesProxy = $true
    }
  }
  $text = $text.Replace($proxyMarker, "")

  $firstbootMarker = "    # lospor-kit: firstboot`n"
  $carriesFirstboot = $false
  if ($Firstboot -and $text.Contains($firstbootMarker)) {
    $text = $text.Replace($firstbootMarker, (ConvertTo-LosporFirstbootCommand $Firstboot))
    $carriesFirstboot = $true
  } else {
    $text = $text.Replace($firstbootMarker, "")
  }
  return [pscustomobject] @{ Text = $text; CarriesBootstrap = $carriesBootstrap; SetsPassword = $setsPassword; CarriesFirstboot = $carriesFirstboot; CarriesProxy = $carriesProxy; CarriesNetwork = $carriesNetwork }
}

<#
  The late-command that makes the new system install LOSPOR at its first boot:
  the first-boot script and its service, and the wizard's answers copied from
  the seed disk's lospor folder, root-only. The answers are files beside
  user-data, never inside it: Ubuntu's installer keeps user-data in its logs.
#>
function ConvertTo-LosporFirstbootCommand([string] $Firstboot) {
  $utf8 = New-Object System.Text.UTF8Encoding($false)
  $scriptBytes = $utf8.GetBytes(($Firstboot -replace "`r`n", "`n"))
  $sha256 = [System.Security.Cryptography.SHA256]::Create()
  try { $scriptSha = -join ($sha256.ComputeHash($scriptBytes) | ForEach-Object { $_.ToString("x2") }) } finally { $sha256.Dispose() }
  $unit = "[Unit]`n" +
    "Description=LOSPOR Hospital first installation from the Windows wizard's answers`n" +
    "ConditionPathExists=/var/lib/lospor-firstboot/answers.env`n" +
    # time-sync.target as well as the network: readiness fails the install if the
    # clock is not confirmed synchronized, and first boot otherwise reaches that
    # check seconds after boot, before systemd-timesyncd has confirmed anything.
    "Wants=network-online.target time-sync.target`n" +
    "After=network-online.target time-sync.target docker.service hv-kvp-daemon.service`n`n" +
    "[Service]`nType=oneshot`nExecStart=/bin/sh /usr/local/lib/lospor/lospor-firstboot.sh`nTimeoutStartSec=4h`n`n" +
    "[Install]`nWantedBy=multi-user.target`n"
  $script = "/target/usr/local/lib/lospor/lospor-firstboot.sh"
  $service = "/target/etc/systemd/system/firstboot-lospor.service"
  return "    - |`n      set -e`n      install -d -m 0755 /target/usr/local/lib/lospor`n" +
    "      printf '%s' '$([Convert]::ToBase64String($scriptBytes))' | base64 -d > $script`n" +
    "      printf '%s  %s\n' '$scriptSha' $script | sha256sum -c --quiet -`n" +
    "      chmod 0755 $script`n" +
    "      printf '%s' '$([Convert]::ToBase64String($utf8.GetBytes($unit)))' | base64 -d > $service`n" +
    "      chmod 0644 $service`n" +
    "      mkdir -p /run/lospor-answers`n" +
    "      mount -t vfat -o ro /dev/disk/by-label/CIDATA /run/lospor-answers`n" +
    "      test -f /run/lospor-answers/lospor/answers.env`n" +
    "      install -d -m 0700 /target/var/lib/lospor-firstboot`n" +
    "      for answer in /run/lospor-answers/lospor/*; do install -m 0600 `"`$answer`" /target/var/lib/lospor-firstboot/; done`n" +
    "      umount /run/lospor-answers`n" +
    "    - curtin in-target -- systemctl enable firstboot-lospor.service`n"
}

# ── the wizard's answers ────────────────────────────────────────────────────

<#
  What the installer will be told, checked before anything is created, with the
  same rules the server applies (install-guided.sh, lospor-firstboot.sh and the
  appliance's password policy). Each problem names its field, in English and
  Bulgarian.
#>
<# A dotted IPv4 address, four numbers from 0 to 255. #>
function Test-LosporIpv4([string] $Text) {
  if ($Text -notmatch '^\d{1,3}(\.\d{1,3}){3}$') { return $false }
  foreach ($octet in $Text.Split(".")) { if ([int] $octet -gt 255) { return $false } }
  return $true
}

<#
  IP mode (1.12.0): the clinical address is the server's own fixed address and
  Research is the same address on port 8443, because without DNS there is no
  second name to tell the two sites apart. Called after the wizard has its
  answers, so the rest of the kit sees the two addresses it always saw.
#>
$script:LosporResearchPort = 8443

<# A fixed address: in IP mode always, and in DNS-name mode when the operator asks for it (1.15.2). #>
function Test-LosporFixedAddress([hashtable] $Answers) {
  if ($Answers.ContainsKey("AccessMode") -and $Answers["AccessMode"] -eq "ip") { return $true }
  return ($Answers.ContainsKey("FixedAddress") -and [bool] $Answers["FixedAddress"])
}
function Set-LosporIpAddresses([hashtable] $Answers) {
  if ($Answers.ContainsKey("AccessMode") -and $Answers["AccessMode"] -eq "ip") {
    $address = ([string] $Answers["ServerAddress"]).Trim()
    $Answers["ClinicalDomain"] = $address
    $Answers["ResearchDomain"] = "$($address):$($script:LosporResearchPort)"
  }
}

function Test-LosporInstallAnswers([hashtable] $Answers) {
  $problems = New-Object System.Collections.Generic.List[object]
  $add = { param($Field, $En, $Bg) $problems.Add([pscustomobject] @{ Field = $Field; En = $En; Bg = $Bg }) }
  $value = { param($Key) if ($Answers.ContainsKey($Key) -and $null -ne $Answers[$Key]) { ([string] $Answers[$Key]).Trim() } else { "" } }
  $hostname = '^(?=.{1,253}$)([A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z][A-Za-z0-9-]{0,62}$'

  if (@("bg", "en") -notcontains (& $value "Locale")) { & $add "Locale" "Choose Bulgarian or English." "Изберете български или английски." }
  $clinical = & $value "ClinicalDomain"
  $research = & $value "ResearchDomain"
  $mode = & $value "TlsMode"
  $fixed = Test-LosporFixedAddress $Answers
  if ($fixed) {
    # IP mode (1.12.0): the server has one fixed address and no DNS names. The
    # clinical address is that address; Research is the same address on a port.
    $address = & $value "ServerAddress"
    if (-not (Test-LosporIpv4 $address)) { & $add "ServerAddress" "The server address must be an IPv4 address, for example 192.168.1.50." "Адресът на сървъра трябва да е IPv4 адрес, например 192.168.1.50." }
    elseif ($address -match '^(0|127|169\.254|22[4-9]|2[3-5][0-9])\.') { & $add "ServerAddress" "Enter a valid fixed address for the server on the hospital network." "Въведете валиден постоянен адрес на сървъра в болничната мрежа." }
    $prefix = & $value "PrefixLength"
    if ($prefix -notmatch '^\d{1,2}$' -or [int] $prefix -lt 8 -or [int] $prefix -gt 30) { & $add "PrefixLength" "The network prefix is a number from 8 to 30, for example 24 for 255.255.255.0." "Дължината на мрежовия префикс е число от 8 до 30, например 24 за 255.255.255.0." }
    $gateway = & $value "Gateway"
    if (-not (Test-LosporIpv4 $gateway)) { & $add "Gateway" "The gateway must be an IPv4 address, for example 192.168.1.1." "Шлюзът трябва да е IPv4 адрес, например 192.168.1.1." }
    elseif ($address -and (Test-LosporIpv4 $address) -and $address -eq $gateway) { & $add "Gateway" "The gateway cannot be the server's own address." "Шлюзът не може да е адресът на самия сървър." }
    $dnsText = & $value "Dns"
    $dnsServers = @($dnsText -split '[,\s;]+' | Where-Object { $_ })
    if ($dnsServers.Count -eq 0 -or @($dnsServers | Where-Object { -not (Test-LosporIpv4 $_) }).Count -gt 0) { & $add "Dns" "Enter one or two DNS servers as IPv4 addresses, separated by a comma." "Въведете един или два DNS сървъра като IPv4 адреси, разделени със запетая." }
    if ((& $value "AccessMode") -eq "ip" -and $mode -eq "acme") { & $add "TlsMode" "A public authority does not issue certificates for an IP address. Use the hospital certificate authority, or a local certificate for testing." "Публичен удостоверител не издава сертификати за IP адрес. Използвайте собствения удостоверителен център на болницата или локален сертификат за тест." }
  }
  if ((& $value "AccessMode") -ne "ip") {
    if ($clinical -notmatch $hostname) { & $add "ClinicalDomain" "The clinical address must be a full DNS name, for example lospor.hospital.bg." "Клиничният адрес трябва да е пълно DNS име, например lospor.hospital.bg." }
    if ($research -notmatch $hostname) { & $add "ResearchDomain" "The research address must be a full DNS name, for example lospor-research.hospital.bg." "Адресът за изследвания трябва да е пълно DNS име, например lospor-research.hospital.bg." }
    if ($clinical -and $clinical -eq $research) { & $add "ResearchDomain" "The research address must differ from the clinical address." "Адресът за изследвания трябва да е различен от клиничния." }
  }
  if (@("operator", "acme", "local") -notcontains $mode) { & $add "TlsMode" "Choose how the certificate is provided." "Изберете как се осигурява сертификатът." }
  if ($mode -eq "acme" -and (& $value "AcmeEmail") -notmatch '^[^\s@]+@[^\s@]+\.[^\s@]+$') { & $add "AcmeEmail" "Let's Encrypt needs an email address for its notices." "Let's Encrypt изисква имейл адрес за известията." }
  foreach ($field in @(
      @("HospitalName", "Hospital name", "Име на болницата"),
      @("HospitalCity", "City", "Град"),
      @("AdminFirstName", "Administrator's first name", "Собствено име на администратора"),
      @("AdminLastName", "Administrator's last name", "Фамилия на администратора"))) {
    $text = & $value $field[0]
    if (-not $text) { & $add $field[0] "$($field[1]) is required." "$($field[2]) е задължително." }
    elseif ($text.Length -gt 256 -or $text -match '[''"\\$`]' -or $text -match '[\x00-\x1f]') { & $add $field[0] "$($field[1]) may not contain quotes, backslashes, dollar signs or backticks." "$($field[2]) не може да съдържа кавички, обратни наклонени черти, знак за долар или обратни апострофи." }
  }
  if ((& $value "AdminEmail") -notmatch '^[^\s@''"\\$`]+@[^\s@''"\\$`]+\.[^\s@''"\\$`]+$') { & $add "AdminEmail" "The administrator email is not a valid address." "Имейлът на администратора не е валиден адрес." }
  if ((& $value "AdminUsername") -cnotmatch '^[A-Za-z][A-Za-z0-9._-]{2,63}$') { & $add "AdminUsername" "The username needs 3 to 64 characters: a Latin letter first, then Latin letters, numbers, dots, dashes or underscores." "Потребителското име трябва да е от 3 до 64 знака: първо латинска буква, след това латински букви, цифри, точки, тирета или долни черти." }
  $version = & $value "ReleaseVersion"
  if ($version -and $version -notmatch '^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$') { & $add "ReleaseVersion" "The release version is not valid." "Версията на изданието не е валидна." }
  $proxy = & $value "Proxy"
  if ($proxy -and -not (Test-LosporProxy $proxy)) { & $add "Proxy" "The proxy must look like http://proxy.hospital.bg:8080, without a user name or password." "Проксито трябва да е във вида http://proxy.hospital.bg:8080, без потребителско име и парола." }
  return ,$problems.ToArray()
}

<#
  A proxy the server reaches the internet through (1.11.1): http:// or https://,
  a host and an optional port, nothing else. No user name or password: Ubuntu's
  installer keeps its configuration in logs.
#>
function Test-LosporProxy([string] $Proxy) {
  if ($Proxy -notmatch '^https?://([A-Za-z0-9]([A-Za-z0-9.-]{0,251}[A-Za-z0-9])?)(:([0-9]{1,5}))?/?$') { return $false }
  if ($Matches[4] -and ([int] $Matches[4] -lt 1 -or [int] $Matches[4] -gt 65535)) { return $false }
  return $true
}

<#
  The late-command that sends the installed server's own downloads through the
  proxy: apt (Ubuntu's updates, also from Status), Docker (the release images),
  the LOSPOR first boot and update agent (the release itself), and what is
  typed at the console (/etc/environment, and sudo is told to keep the proxy
  variables, which it clears by default). The appliance's own names and this
  machine stay direct, so its health checks never leave it. The containers are
  not given the proxy: their traffic stays inside the hospital.
#>
function ConvertTo-LosporProxyCommand([string] $Proxy, [string[]] $Direct) {
  $utf8 = New-Object System.Text.UTF8Encoding($false)
  $proxy = $Proxy.TrimEnd("/")
  $noProxy = (@("localhost", "127.0.0.1", "::1") + @($Direct | Where-Object { $_ })) -join ","
  $apt = "Acquire::http::Proxy `"$proxy`";`nAcquire::https::Proxy `"$proxy`";`n"
  $unit = "[Service]`nEnvironment=`"HTTP_PROXY=$proxy`" `"HTTPS_PROXY=$proxy`" `"NO_PROXY=$noProxy`" `"http_proxy=$proxy`" `"https_proxy=$proxy`" `"no_proxy=$noProxy`"`n"
  $environment = "http_proxy=$proxy`nhttps_proxy=$proxy`nno_proxy=$noProxy`nHTTP_PROXY=$proxy`nHTTPS_PROXY=$proxy`nNO_PROXY=$noProxy`n"
  $sudoers = "Defaults env_keep += `"http_proxy https_proxy no_proxy HTTP_PROXY HTTPS_PROXY NO_PROXY`"`n"
  $b64 = { param($Text) [Convert]::ToBase64String($utf8.GetBytes($Text)) }
  $command = "    - |`n      set -e`n" +
    "      printf '%s' '$(& $b64 $apt)' | base64 -d > /target/etc/apt/apt.conf.d/95lospor-proxy`n"
  foreach ($service in @("docker.service", "firstboot-lospor.service", "lospor-update-agent.service")) {
    $command += "      install -d -m 0755 /target/etc/systemd/system/$service.d`n" +
      "      printf '%s' '$(& $b64 $unit)' | base64 -d > /target/etc/systemd/system/$service.d/lospor-proxy.conf`n"
  }
  $command += "      printf '%s' '$(& $b64 $environment)' | base64 -d >> /target/etc/environment`n" +
    "      printf '%s' '$(& $b64 $sudoers)' | base64 -d > /target/etc/sudoers.d/95-lospor-proxy`n" +
    "      chmod 0440 /target/etc/sudoers.d/95-lospor-proxy`n" +
    "      curtin in-target -- visudo -cf /etc/sudoers.d/95-lospor-proxy`n"
  return $command
}

<# The appliance's password policy: 8 to 256 characters, an uppercase letter, a number and a symbol. #>
function Test-LosporAdminPassword([string] $Password) {
  $missing = New-Object System.Collections.Generic.List[object]
  if ($Password.Length -lt 8 -or $Password.Length -gt 256) { $missing.Add([pscustomobject] @{ En = "8 to 256 characters"; Bg = "от 8 до 256 знака" }) }
  if ($Password -cnotmatch '[A-Z]') { $missing.Add([pscustomobject] @{ En = "an uppercase letter"; Bg = "главна буква" }) }
  if ($Password -notmatch '[0-9]') { $missing.Add([pscustomobject] @{ En = "a number"; Bg = "цифра" }) }
  if ($Password -notmatch '[^A-Za-z0-9]') { $missing.Add([pscustomobject] @{ En = "a symbol"; Bg = "символ" }) }
  if ($Password -match '[\r\n]') { $missing.Add([pscustomobject] @{ En = "no line breaks"; Bg = "без нов ред" }) }
  return ,$missing.ToArray()
}

<# answers.env as lospor-firstboot.sh reads it: a header, then KEY=value lines, LF. #>
function ConvertTo-LosporInstallAnswers([hashtable] $Answers) {
  $map = [ordered] @{
    LOSPOR_DEFAULT_LOCALE = "Locale"; LOSPOR_RELEASE_VERSION = "ReleaseVersion"
    HOSPITAL_CLINICAL_DOMAIN = "ClinicalDomain"; HOSPITAL_RESEARCH_DOMAIN = "ResearchDomain"
    HOSPITAL_TLS_MODE = "TlsMode"; ACME_EMAIL = "AcmeEmail"
    HOSPITAL_INSTITUTION_NAME = "HospitalName"; HOSPITAL_INSTITUTION_CITY = "HospitalCity"
    HOSPITAL_BOOTSTRAP_ADMIN_EMAIL = "AdminEmail"; HOSPITAL_BOOTSTRAP_ADMIN_USERNAME = "AdminUsername"
    HOSPITAL_BOOTSTRAP_ADMIN_FIRST_NAME = "AdminFirstName"; HOSPITAL_BOOTSTRAP_ADMIN_LAST_NAME = "AdminLastName"
  }
  $lines = New-Object System.Collections.Generic.List[string]
  $lines.Add("LOSPOR-HOSPITAL-INSTALL-ANSWERS-V1")
  foreach ($key in $map.Keys) {
    $name = $map[$key]
    if (-not $Answers.ContainsKey($name) -or -not ([string] $Answers[$name]).Trim()) { continue }
    if ($key -eq "ACME_EMAIL" -and $Answers["TlsMode"] -ne "acme") { continue }
    $lines.Add("$key=$(([string] $Answers[$name]).Trim())")
  }
  return ($lines -join "`n") + "`n"
}

<#
  Whether a VM's MAC is to be made static (1.11.1): only a dynamic one that
  Hyper-V has already assigned, which is the MAC Ubuntu installed with.
#>
function Test-LosporMacToFreeze($Dynamic, [string] $Mac) {
  return [bool] $Dynamic -and $Mac -match '^[0-9A-Fa-f]{12}$' -and $Mac -ne "000000000000"
}

<# The first IPv4 address, and the MAC written as DHCP servers show it: 00-15-5D-00-69-04. #>
function ConvertTo-LosporVmNetwork([string[]] $Addresses, [string] $Mac) {
  $address = @($Addresses) | Where-Object { $_ -match '^\d{1,3}(\.\d{1,3}){3}$' } | Select-Object -First 1
  $pretty = $null
  if ($Mac -match '^[0-9A-Fa-f]{12}$' -and $Mac -ne "000000000000") {
    $pretty = (($Mac.ToUpperInvariant() -split '(..)') | Where-Object { $_ }) -join '-'
  }
  return [pscustomobject] @{ Address = $address; Mac = $pretty }
}

<#
  The sentence that says which address to reserve in DHCP, for the wizard's
  last window (1.11.2). The wizard has two ways to end: the progress window and,
  in the console, a plain message; both say it, from here.
#>
function Get-LosporDhcpHint([string] $Address, [string] $Mac, [string] $Locale) {
  if (-not $Address) { return "" }
  if ($Locale -eq "en") {
    $for = if ($Mac) { " for MAC $Mac" } else { "" }
    return "Ask IT to reserve $Address in DHCP$for, or to give the server that fixed address. Otherwise the server can get another address later and the DNS names stop reaching it."
  }
  $for = if ($Mac) { " за MAC $Mac" } else { "" }
  return "Помолете ИТ да резервира $Address в DHCP$for или да даде на сървъра този постоянен адрес. Иначе по-късно сървърът може да получи друг адрес и DNS имената вече няма да водят до него."
}

<# The same, from the result file the kit wrote: its address and mac are there only when Hyper-V reported them. #>
function Get-LosporDhcpHintFor($Result, [string] $Locale) {
  if (-not $Result) { return "" }
  $address = if ($Result.PSObject.Properties["address"]) { [string] $Result.address } else { "" }
  $mac = if ($Result.PSObject.Properties["mac"]) { [string] $Result.mac } else { "" }
  return Get-LosporDhcpHint $address $mac $Locale
}

<#
  The guest's key-value items, as Hyper-V returns them (Msvm_KvpExchangeDataItem
  XML), as a name-to-value table.
#>
function ConvertFrom-LosporKvpItems([string[]] $Items) {
  $table = @{}
  foreach ($item in @($Items)) {
    if (-not $item) { continue }
    try { $xml = [xml] $item } catch { continue }
    $name = $null; $data = $null
    foreach ($property in $xml.INSTANCE.PROPERTY) {
      if ($property.NAME -eq "Name") { $name = [string] $property.VALUE }
      if ($property.NAME -eq "Data") { $data = [string] $property.VALUE }
    }
    if ($name) { $table[$name] = $data }
  }
  return $table
}

<#
  A hospital .pfx, read on Windows before anything is created: whether it holds
  a server certificate with its key for both names, how long it is valid, and
  whether the hospital's root authority is inside it.
#>
function Get-LosporPemNotAfter([string] $Path) {
  # The first certificate of a PEM chain is the server certificate. Returns the
  # date it stops being valid, or $null if the file holds none that can be read.
  try {
    $text = Get-Content -Raw -LiteralPath $Path -ErrorAction Stop
    $block = [regex]::Match($text, '-----BEGIN CERTIFICATE-----(.+?)-----END CERTIFICATE-----', 'Singleline')
    if (-not $block.Success) { return $null }
    $bytes = [Convert]::FromBase64String(($block.Groups[1].Value -replace '\s', ''))
    return (New-Object System.Security.Cryptography.X509Certificates.X509Certificate2 -ArgumentList (, $bytes)).NotAfter
  } catch { return $null }
}

function Get-LosporPfxSummary([string] $Path, [string] $Password, [string[]] $Names) {
  $collection = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2Collection
  $flags = [System.Security.Cryptography.X509Certificates.X509KeyStorageFlags]::DefaultKeySet
  $ephemeral = [Enum]::GetNames([System.Security.Cryptography.X509Certificates.X509KeyStorageFlags]) -contains "EphemeralKeySet"
  if ($ephemeral) { $flags = [System.Security.Cryptography.X509Certificates.X509KeyStorageFlags]::EphemeralKeySet }
  try { $collection.Import($Path, $Password, $flags) } catch { return [pscustomobject] @{ Opened = $false } }
  $leaf = $null; $hasRoot = $false
  foreach ($certificate in $collection) {
    if ($certificate.HasPrivateKey -and -not $leaf) { $leaf = $certificate }
    if ($certificate.Subject -eq $certificate.Issuer -and -not $certificate.HasPrivateKey) { $hasRoot = $true }
  }
  $dnsNames = @()
  if ($leaf) {
    foreach ($extension in $leaf.Extensions) {
      if ($extension.Oid.Value -eq "2.5.29.17") {
        # Both the names and, for IP mode, the addresses ("IP Address=192.168.1.50").
        $dnsNames = @([regex]::Matches($extension.Format($false), '(?:DNS Name|IP Address)=([^,\s]+)') | ForEach-Object { $_.Groups[1].Value.ToLowerInvariant() })
      }
    }
  }
  $covered = { param($Name) $lower = $Name.ToLowerInvariant(); foreach ($dns in $dnsNames) { if ($dns -eq $lower) { return $true }; if ($dns.StartsWith("*.") -and $lower.EndsWith($dns.Substring(1)) -and ($lower.Split(".").Count -eq $dns.Split(".").Count)) { return $true } }; return $false }
  $missing = @($Names | Where-Object { $_ -and -not (& $covered $_) })
  return [pscustomobject] @{
    Opened = $true
    HasKey = [bool] $leaf
    MissingNames = $missing
    NotAfter = if ($leaf) { $leaf.NotAfter } else { $null }
    HasRoot = $hasRoot
  }
}

<#
  Finds the one release.lock in $Folder and checks it against every file its
  own artifact lines name (manifest, deployment archive, security evidence,
  every offline image part), plus the checksum sidecar and detached signature
  the installer also requires. Returns $null if there is no lock, or is not
  exactly one; otherwise a pscustomobject with Version, LockPath and Problems
  (empty means complete).

  Existence and exact byte size only -- not a SHA-256 recompute, which the
  installer that runs inside the VM already does against the operator's own
  selected digest and the signature, over these same bytes. This check exists
  so a folder missing the signature, the deployment archive, the security
  evidence, or one image part is refused here, on Windows, in seconds, rather
  than accepted as "offline: complete" and failing 10-20 minutes later inside
  the VM after Ubuntu has already installed -- or, worse, silently falling
  back to an online install a hospital without internet cannot complete.
#>
function Test-LosporOfflineRelease([string] $Folder) {
  $locks = @(Get-ChildItem -LiteralPath $Folder -Filter "lospor-hospital-*-release.lock" -File -ErrorAction SilentlyContinue)
  if ($locks.Count -ne 1) { return $null }
  $lock = $locks[0]
  $version = $lock.Name -replace '^lospor-hospital-(.+)-release\.lock$', '$1'
  $problems = New-Object System.Collections.Generic.List[string]

  $sidecar = Get-Item -LiteralPath (Join-Path $Folder "$($lock.Name).sha256") -ErrorAction SilentlyContinue
  if (-not $sidecar) { $problems.Add("$($lock.Name).sha256") }
  $signature = Get-Item -LiteralPath (Join-Path $Folder "$($lock.Name).sig") -ErrorAction SilentlyContinue
  if (-not $signature) { $problems.Add("$($lock.Name).sig") }
  elseif ($signature.Length -ne 64) { $problems.Add("$($lock.Name).sig is not 64 bytes") }

  $lines = @(Get-Content -LiteralPath $lock.FullName | Where-Object { $_ -match "^artifact`t" })
  if ($lines.Count -eq 0) { $problems.Add("release.lock names no artifacts") }
  foreach ($line in $lines) {
    $fields = $line -split "`t"
    if ($fields.Count -ne 6) { $problems.Add("release.lock has a malformed artifact line"); continue }
    $file = $fields[3]
    $expectedBytes = 0L
    if (-not [int64]::TryParse($fields[4], [ref] $expectedBytes) -or $expectedBytes -lt 1) {
      $problems.Add("release.lock names an invalid size for $file"); continue
    }
    $item = Get-Item -LiteralPath (Join-Path $Folder $file) -ErrorAction SilentlyContinue
    if (-not $item) { $problems.Add($file) }
    elseif ($item.Length -ne $expectedBytes) { $problems.Add("$file is $($item.Length) bytes, the lock names $expectedBytes") }
  }

  return [pscustomobject] @{ Version = $version; LockPath = $lock.FullName; Problems = $problems.ToArray() }
}

<#
  How far along the installation is, 0 to 1, for the wizard's progress bar.
  Each stage has its share of the bar, sized by how long it usually takes:
  getting Ubuntu ready (about 5 minutes), installing Ubuntu (about 18),
  starting the server (about 3) and installing LOSPOR (10 to 40). Within a
  stage the bar moves with the time spent in it, slowing as it nears the
  stage's end and never reaching it, so a long stage still moves and a short
  one does not jump. While LOSPOR installs, the server's step ("4/8") places
  the bar, and the time spent in that step moves it within the step.
#>
$LosporProgressStages = [ordered] @{
  prepare  = @(0.00, 0.10, 300)
  ubuntu   = @(0.10, 0.30, 1080)
  starting = @(0.40, 0.05, 180)
  lospor   = @(0.45, 0.55, 1500)
}

function Get-LosporProgressFraction([string] $Stage, [double] $StageSeconds, [string] $Step = "") {
  if ($Stage -eq "installed") { return 1.0 }
  if (-not $LosporProgressStages.Contains($Stage)) { return 0.0 }
  $start, $span, $expected = $LosporProgressStages[$Stage]
  $within = { param([double] $Seconds, [double] $Typical) [Math]::Min(0.95, 1.0 - [Math]::Exp(-[Math]::Max(0.0, $Seconds) / $Typical)) }
  if ($Stage -eq "lospor" -and $Step -match '^(\d+)/(\d+)$' -and [int] $Matches[2] -gt 0) {
    $total = [int] $Matches[2]
    $reached = [Math]::Min([int] $Matches[1], $total)
    # Step N is under way: the N-1 before it are done.
    $done = [Math]::Max(0, $reached - 1) / $total
    if ($reached -eq 0) { $done = 0 }
    return $start + $span * ($done + (& $within $StageSeconds 240) / $total)
  }
  return $start + $span * (& $within $StageSeconds $expected)
}
