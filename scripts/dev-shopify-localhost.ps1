$ErrorActionPreference = "Stop"
$env:NODE_OPTIONS = "--dns-result-order=ipv4first"

# mkcert tries to update Java's global cacerts when keytool is on PATH. On this
# Windows machine that requires elevated permissions and makes Shopify CLI fail,
# even though the system localhost CA is already installed. Hide Java/keytool for
# this process only; browsers still use the Windows trust store.
$env:JAVA_HOME = ""
$env:PATH = (($env:PATH -split ';') | Where-Object { $_ -and ($_ -notmatch 'Java|jdk|jre') }) -join ';'

npx shopify app dev --use-localhost @args
