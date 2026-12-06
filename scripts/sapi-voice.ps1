# Narration with Windows SAPI + per-word start times (for pop-word captions and expression cues).
# usage: powershell -File scripts/sapi-voice.ps1 -Out public/plant/voice.wav -Json public/plant/words.json -Voice "Microsoft Zira Desktop" -Rate -1 -Lines "line one|line two"
# Lines are spoken in order with a short pause between them (the "|" separator).
param([string]$Out, [string]$Json, [string]$Voice = "Microsoft Zira Desktop", [int]$Rate = -1, [string]$Lines, [int]$PauseMs = 450)
Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
$s.SelectVoice($Voice); $s.Rate = $Rate
$words = New-Object System.Collections.ArrayList
$s.add_SpeakProgress({ param($o, $e) [void]$words.Add(@{ t = [math]::Round($e.AudioPosition.TotalSeconds, 3); w = $e.Text }) })
$pb = New-Object System.Speech.Synthesis.PromptBuilder
$parts = $Lines -split '\|'
for ($i = 0; $i -lt $parts.Count; $i++) { $pb.AppendText($parts[$i].Trim()); if ($i -lt $parts.Count - 1) { $pb.AppendBreak([TimeSpan]::FromMilliseconds($PauseMs)) } }
New-Item -ItemType Directory -Force (Split-Path $Out) | Out-Null
$s.SetOutputToWaveFile($Out); $s.Speak($pb); $s.SetOutputToNull(); $s.Dispose()
$words | ConvertTo-Json -Compress | Out-File -Encoding utf8 $Json
"words: $($words.Count)"
