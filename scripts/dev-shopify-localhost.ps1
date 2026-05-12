$ErrorActionPreference = "Stop"
$env:NODE_OPTIONS = "--dns-result-order=ipv4first"
npx shopify app dev --use-localhost @args
