# Lance une commande du Toolkit (bin/up -d, bin/stop, bin/logs...) depuis un conteneur Linux,
# le Toolkit et ses données étant dans la VM Docker sous /var/lib/texlib.
# Exemples :
#   .\phase0\toolkit.ps1 bin/up -d
#   .\phase0\toolkit.ps1 bin/stop
param([Parameter(ValueFromRemainingArguments = $true)][string[]]$Commande = @('bin/up', '-d'))
$cmd = ($Commande -join ' ')
docker run --rm -t `
  -v /var/run/docker.sock:/var/run/docker.sock `
  -v /var/lib/texlib:/var/lib/texlib `
  -w /var/lib/texlib/toolkit `
  docker:cli sh -c "apk add -q --no-cache bash coreutils sed grep findutils util-linux >/dev/null && $cmd"
