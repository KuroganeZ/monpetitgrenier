# Recette OAuth uniquement. Aucune base ni compte réel ; ports loopback dédiés.
# Exécuter avec powershell -NoProfile -File scripts/mcp-oauth-local.ps1 depuis le dépôt.
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$run = [Guid]::NewGuid().ToString('N').Substring(0,8)
$kc = "mpg-oauth-keycloak-$run"
$db = "mpg-oauth-db-$run"
$network = "mpg-oauth-net-$run"
$tmp = Join-Path ([IO.Path]::GetTempPath()) "mpg-oauth-$run"
[IO.Directory]::CreateDirectory($tmp) | Out-Null
$realm = (Resolve-Path 'e2e/fixtures/mcp-oauth-keycloak-realm.json').Path
$kcStarted = $false
$dbStarted = $false
$networkCreated = $false
$result = 1
try {
    docker network create $network | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Réseau isolé de recette indisponible.' }
    $networkCreated = $true
    docker run --rm -d --name $db --network $network -e POSTGRES_PASSWORD=mpg-oauth-test-only -p 127.0.0.1:55449:5432 postgres:16-alpine
    if ($LASTEXITCODE -ne 0) { throw 'Démarrage de la base jetable impossible.' }
    $dbStarted = $true
    for ($i=0; $i -lt 30; $i++) {
        docker exec $db pg_isready -U postgres *> $null
        if ($LASTEXITCODE -eq 0) { break }
        Start-Sleep 1
    }
    if ($LASTEXITCODE -ne 0) { throw 'Base jetable indisponible.' }
    docker exec $db createdb -U postgres keycloak
    if ($LASTEXITCODE -ne 0) { throw 'Base Keycloak de recette indisponible.' }
    $startup = 'set -e; if [ ! -f /tmp/server.p12 ]; then keytool -genkeypair -storepass testonlypassword -storetype PKCS12 -keyalg RSA -keysize 2048 -dname CN=localhost -alias server -ext SAN=dns:localhost,ip:127.0.0.1 -keystore /tmp/server.p12 -validity 2; keytool -exportcert -rfc -storepass testonlypassword -keystore /tmp/server.p12 -alias server -file /tmp/cert.pem; fi; exec /opt/keycloak/bin/kc.sh start-dev --features=resource-indicators --https-key-store-file=/tmp/server.p12 --https-key-store-password=testonlypassword --hostname=https://localhost:58443 --import-realm'
    docker run -d --name $kc --network $network --label "mpg.oauth.recipe=$run" -e KC_DB=postgres -e "KC_DB_URL=jdbc:postgresql://${db}:5432/keycloak" -e KC_DB_USERNAME=postgres -e KC_DB_PASSWORD=mpg-oauth-test-only -p 127.0.0.1:58443:8443 --mount "type=bind,source=$realm,target=/opt/keycloak/data/import/mpg-oauth-test-realm.json,readonly" --entrypoint /bin/bash quay.io/keycloak/keycloak:26.8.4 -c $startup
    if ($LASTEXITCODE -ne 0) { throw 'Démarrage Keycloak impossible (port pris ou Docker indisponible).' }
    $kcStarted = $true
    for ($i=0; $i -lt 60; $i++) {
        docker exec $kc test -f /tmp/cert.pem
        if ($LASTEXITCODE -eq 0) { break }
        Start-Sleep 1
    }
    docker cp "${kc}:/tmp/cert.pem" "$tmp\cert.pem"
    if (!(Test-Path -LiteralPath "$tmp\cert.pem")) { throw 'Certificat de recette indisponible.' }
    docker cp "${kc}:/tmp/server.p12" "$tmp\server.p12"
    if ($LASTEXITCODE -ne 0) { throw 'Keystore de recette indisponible.' }
    $env:NODE_EXTRA_CA_CERTS = "$tmp\cert.pem"
    $env:MPG_MCP_TEST_PFX = "$tmp\server.p12"
    $env:MPG_MCP_OAUTH_ISSUER = 'https://localhost:58443/realms/mpg-oauth-test'
    for ($i=0; $i -lt 90; $i++) {
        node -e "fetch(process.env.MPG_MCP_OAUTH_ISSUER+'/.well-known/openid-configuration').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
        if ($LASTEXITCODE -eq 0) { break }
        Start-Sleep 1
    }
    if ($LASTEXITCODE -ne 0) { throw 'Discovery Keycloak de recette inaccessible.' }
    $env:E2E_DATABASE_URL = 'postgresql://postgres:mpg-oauth-test-only@127.0.0.1:55449/postgres'
    $env:DATABASE_URL = $env:E2E_DATABASE_URL
    $env:MPG_MCP_ENABLED = 'true'
    $env:MPG_MCP_OAUTH_ENABLED = 'true'
    $env:MPG_MCP_OPERATOR_TOKENS_ENABLED = 'false'
    $env:MPG_MCP_OAUTH_PROVIDER_TEST = '1'
    $env:MPG_MCP_TEST_KEYCLOAK_CONTAINER = $kc
    $env:MPG_MCP_OAUTH_RESOURCE = 'https://localhost:58444/api/mcp'
    $env:MPG_MCP_OAUTH_INTROSPECTION_URL = $env:MPG_MCP_OAUTH_ISSUER + '/protocol/openid-connect/token/introspect'
    $env:MPG_MCP_OAUTH_INTROSPECTION_CONNECT_HOST = '127.0.0.1' # boucle locale de recette uniquement ; identité TLS localhost conservée
    $env:MPG_MCP_OAUTH_INTROSPECTION_CLIENT_ID = $env:MPG_MCP_OAUTH_RESOURCE
    $env:MPG_MCP_OAUTH_INTROSPECTION_CLIENT_SECRET = 'mpg-resource-test-secret'
    npx --no-install prisma generate
    if ($LASTEXITCODE -ne 0) { throw 'Génération Prisma échouée.' }
    npx --no-install prisma migrate deploy
    if ($LASTEXITCODE -ne 0) { throw 'Migration de recette échouée.' }
    npx --no-install playwright test e2e/mcp-oauth-provider.spec.ts
    $result = $LASTEXITCODE
} finally {
    if ($kcStarted) { docker rm -f $kc | Out-Null }
    if ($dbStarted) { docker stop $db | Out-Null }
    if ($networkCreated) { docker network rm $network | Out-Null }
    foreach ($file in @("$tmp\server.p12", "$tmp\cert.pem")) {
        if (Test-Path -LiteralPath $file) { Remove-Item -LiteralPath $file }
    }
    if (Test-Path -LiteralPath $tmp) { [IO.Directory]::Delete($tmp, $false) }
}
exit $result
