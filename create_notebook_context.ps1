$ErrorActionPreference = "Stop"

try {
    $root = $PSScriptRoot
    if ([string]::IsNullOrWhiteSpace($root) -or -not (Test-Path -LiteralPath $root -PathType Container)) {
        throw "The project folder could not be detected."
    }

    $utf8Bom = New-Object System.Text.UTF8Encoding($true)
    $errors = New-Object 'System.Collections.Generic.List[string]'

    function New-Builder([string]$Title, [string]$Purpose) {
        $b = New-Object System.Text.StringBuilder
        [void]$b.AppendLine($Title)
        [void]$b.AppendLine("Generated: " + (Get-Date -Format "yyyy-MM-dd HH:mm:ss"))
        [void]$b.AppendLine("Project root: $root")
        [void]$b.AppendLine("Purpose: $Purpose")
        [void]$b.AppendLine("")
        return $b
    }

    function Add-File {
        param(
            [System.Text.StringBuilder]$Builder,
            [string]$RelativePath
        )
        $full = Join-Path $root $RelativePath
        if (-not (Test-Path -LiteralPath $full -PathType Leaf)) {
            $errors.Add("MISSING: $RelativePath")
            return
        }
        try {
            $content = [System.IO.File]::ReadAllText($full, [System.Text.Encoding]::UTF8)
            [void]$Builder.AppendLine("")
            [void]$Builder.AppendLine("================================================================")
            [void]$Builder.AppendLine("FILE: $RelativePath")
            [void]$Builder.AppendLine("================================================================")
            [void]$Builder.AppendLine($content)
        }
        catch {
            $errors.Add("READ ERROR: $RelativePath :: " + $_.Exception.Message)
        }
    }

    $orchestrator = New-Builder "AETHERION MMO - ORCHESTRATOR" "Stable operating instructions for Microsoft 365 Copilot Notebook."
    @(
        "ROLE",
        "Act as the orchestration layer for aetherion-mmo.",
        "Handle architecture, prioritization, source selection, Antigravity execution prompts, and result review.",
        "Do not perform the primary local implementation.",
        "",
        "READ ORDER",
        "1. Read this file.",
        "2. Read 01_AETHERION_PROJECT.txt.",
        "3. Read relevant sections in 02_AETHERION_CLIENT.txt and 03_AETHERION_SERVER.txt.",
        "4. Before a change, verify the current Git status supplied by the user or a fresh local report.",
        "",
        "SAFETY",
        "Do not remove or overwrite existing uncommitted work.",
        "Do not run or instruct git reset, git clean, or git stash.",
        "Do not commit or push unless explicitly requested.",
        "Do not add or update dependencies unless explicitly requested.",
        "Do not delete, move, or rename files unless explicitly requested.",
        "Do not edit .git, node_modules, dist, or backup files.",
        "Do not rewrite App.jsx wholesale.",
        "Do not change duplicated client/server definitions on only one side.",
        "Do not claim success when checks fail.",
        "Do not claim source text was verified when only a summary was available.",
        "",
        "ANTIGRAVITY PROMPT FORMAT",
        "1. Purpose",
        "2. Current assumptions",
        "3. Allowed files and folders",
        "4. Prohibited actions",
        "5. Pre-work Git checks",
        "6. Investigation procedure",
        "7. Minimum necessary changes",
        "8. Lint, build, and other verification",
        "9. Git status and git diff review",
        "10. Completion report requirements",
        "11. Stop conditions for uncertainty or risk"
    ) | ForEach-Object { [void]$orchestrator.AppendLine($_) }

    $project = New-Builder "AETHERION MMO - PROJECT CONTEXT" "Rules, architecture, progress, configuration, and live Git summary."
    @(".gitignore", "AGENTS.md", "PROJECT.md", "PROGRESS.md", "FILE_GUIDE.md", "README.md", "package.json", "eslint.config.js", "vite.config.js", "jsconfig.json", "index.html") |
        ForEach-Object { Add-File -Builder $project -RelativePath $_ }

    [void]$project.AppendLine("")
    [void]$project.AppendLine("================================================================")
    [void]$project.AppendLine("LIVE GIT SNAPSHOT")
    [void]$project.AppendLine("================================================================")
    [void]$project.AppendLine("[git status --short]")
    $status = @(& git -C $root status --short 2>&1)
    if ($LASTEXITCODE -eq 0) {
        if ($status.Count -eq 0) { [void]$project.AppendLine("(clean)") } else { $status | ForEach-Object { [void]$project.AppendLine([string]$_) } }
    } else { [void]$project.AppendLine("FAILED"); $status | ForEach-Object { [void]$project.AppendLine([string]$_) } }
    [void]$project.AppendLine("")
    [void]$project.AppendLine("[git diff --stat]")
    $diff = @(& git -C $root diff --stat 2>&1)
    if ($LASTEXITCODE -eq 0) {
        if ($diff.Count -eq 0) { [void]$project.AppendLine("(no unstaged diff)") } else { $diff | ForEach-Object { [void]$project.AppendLine([string]$_) } }
    } else { [void]$project.AppendLine("FAILED"); $diff | ForEach-Object { [void]$project.AppendLine([string]$_) } }

    $client = New-Builder "AETHERION MMO - CLIENT SOURCE" "Current client source under src, excluding binary assets and backups."
    $srcRoot = Join-Path $root "src"
    $allowed = @(".js", ".jsx", ".css")
    if (Test-Path -LiteralPath $srcRoot -PathType Container) {
        Get-ChildItem -LiteralPath $srcRoot -File -Recurse -Force |
            Where-Object { $allowed -contains $_.Extension.ToLowerInvariant() -and $_.Name -notlike "*.bak" -and $_.Name -notlike "*.backup" } |
            Sort-Object FullName |
            ForEach-Object {
                $relative = $_.FullName.Substring($root.Length).TrimStart("\")
                Add-File -Builder $client -RelativePath $relative
            }
    } else { $errors.Add("MISSING: src") }

    $server = New-Builder "AETHERION MMO - SERVER AND TOOLS" "Server, verification, launch, stop, publishing, repair, and map tooling source."
    @("server.cjs", "verify_project.ps1", "run_online.bat", "stop.bat", "git_push.bat", "repair_app.cjs", "map_editor.html") |
        ForEach-Object { Add-File -Builder $server -RelativePath $_ }

    $outputs = [ordered]@{
        "00_AETHERION_ORCHESTRATOR.txt" = $orchestrator
        "01_AETHERION_PROJECT.txt" = $project
        "02_AETHERION_CLIENT.txt" = $client
        "03_AETHERION_SERVER.txt" = $server
    }

    foreach ($name in $outputs.Keys) {
        [System.IO.File]::WriteAllText((Join-Path $root $name), $outputs[$name].ToString(), $utf8Bom)
    }

    $manifest = New-Builder "AETHERION NOTEBOOK CONTEXT - GENERATION REPORT" "Verify output files and generation errors."
    foreach ($name in $outputs.Keys) {
        $path = Join-Path $root $name
        $lineCount = [System.IO.File]::ReadLines($path).Count
        $size = (Get-Item -LiteralPath $path).Length
        [void]$manifest.AppendLine("$name | lines=$lineCount | bytes=$size")
    }
    [void]$manifest.AppendLine("")
    [void]$manifest.AppendLine("ERRORS")
    if ($errors.Count -eq 0) { [void]$manifest.AppendLine("None") } else { $errors | ForEach-Object { [void]$manifest.AppendLine($_) } }
    [System.IO.File]::WriteAllText((Join-Path $root "AETHERION_NOTEBOOK_GENERATION_REPORT.txt"), $manifest.ToString(), $utf8Bom)

    Write-Host ""
    Write-Host "SUCCESS: Notebook context files created." -ForegroundColor Green
    foreach ($name in $outputs.Keys) { Write-Host (Join-Path $root $name) }
    Write-Host (Join-Path $root "AETHERION_NOTEBOOK_GENERATION_REPORT.txt")
    Write-Host ("Generation errors: " + $errors.Count)
    exit 0
}
catch {
    Write-Host ""
    Write-Host "ERROR: Context creation failed." -ForegroundColor Red
    Write-Host $_.Exception.Message
    exit 1
}
