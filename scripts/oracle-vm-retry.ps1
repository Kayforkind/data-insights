# Launches the navigators-llm A1 instance, retrying across all Chicago ADs
# until "Out of host capacity" clears. Free-tier A1 capacity frees up
# sporadically; this loop claims it the moment it does.
# Stop anytime by deleting this file or killing the powershell process.
$T = "ocid1.tenancy.oc1..aaaaaaaawarglcb4odbludspjwdb6buzwpprd7qjekxa2s5tw55qglbq4gqa"
$SUB = "ocid1.subnet.oc1.us-chicago-1.aaaaaaaanjrrubelbsiv2frwesu6jqhrib2xae4s264orwsmoux5au6rcura"
$IMG = "ocid1.image.oc1.us-chicago-1.aaaaaaaa6liw3c2zmcodamuvg2mp7vkbfcx4vl6hs7qhgfinonif3sdzxw5q"
$ADs = @("eOgH:US-CHICAGO-1-AD-1", "eOgH:US-CHICAGO-1-AD-2", "eOgH:US-CHICAGO-1-AD-3")
$env:SUPPRESS_LABEL_WARNING = "True"
$log = "D:\FreeBuff\data-insights\scripts\oracle-vm-retry.log"
Add-Content $log "$(Get-Date -Format o) retry loop started"
for ($i = 1; $i -le 60; $i++) {
  foreach ($cfg in @(@{o = 2; m = 12 }, @{o = 1; m = 6 })) {
    foreach ($ad in $ADs) {
      $out = oci compute instance launch --availability-domain $ad --compartment-id $T `
        --shape "VM.Standard.A1.Flex" --shape-config "{`"ocpus`":$($cfg.o),`"memoryInGBs`":$($cfg.m)}" `
        --image-id $IMG --subnet-id $SUB --assign-public-ip true --display-name "navigators-llm" `
        --boot-volume-size-in-gbs 50 --ssh-authorized-keys-file "C:\Users\kazim\.ssh\oci_navigators.pub" `
        --wait-for-state RUNNING --max-wait-seconds 420 --wait-interval-seconds 10 2>&1
      if ($out -match "ocid1\.instance\.oc1\.[a-z0-9.]+") {
        Add-Content $log "$(Get-Date -Format o) LAUNCHED: $ad with $($cfg.o) OCPU / $($cfg.m) GB"
        $out | Add-Content $log
        exit 0
      }
      $reason = ($out | Select-String "Out of host capacity|LimitExceeded|NotAuthenticated|code.: .\w+" | Select-Object -First 1)
      $why = "unknown error"
      if ($reason) { $why = $reason.Line }
      Add-Content $log "$(Get-Date -Format o) loop $i $($cfg.o)ocpu $ad : $why"
    }
  }
  Start-Sleep -Seconds 180
}
Add-Content $log "$(Get-Date -Format o) gave up after 60 loops - consider PAYG upgrade"
