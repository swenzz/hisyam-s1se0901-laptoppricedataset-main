$ErrorActionPreference = "Stop"
$workspaceRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path.TrimEnd("\")
if (Test-Path -LiteralPath (Join-Path $workspaceRoot "src\index.html")) {
    $root = $workspaceRoot
} else {
    $projects = @(Get-ChildItem -LiteralPath $workspaceRoot -Directory | Where-Object {
        Test-Path -LiteralPath (Join-Path $_.FullName "src\index.html")
    })
    if ($projects.Count -ne 1) {
        throw "Could not uniquely locate the project folder containing src/index.html."
    }
    $root = $projects[0].FullName.TrimEnd("\")
}
$prefix = "http://localhost:8000/"
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add($prefix)

try {
    $listener.Start()
} catch {
    try {
        $page = Invoke-WebRequest -Uri ($prefix + "src/") -UseBasicParsing
        $csv = Invoke-WebRequest -Uri ($prefix + "src/data/laptop_price.csv") -UseBasicParsing
        if ($page.StatusCode -eq 200 -and $csv.StatusCode -eq 200) {
            Write-Output "Local server ready at http://localhost:8000/"
            exit 0
        }
    } catch {
        throw "Port 8000 is already in use, and the existing server cannot serve this project."
    }

    throw "Port 8000 is already in use, and the existing server cannot serve this project."
}

Write-Output "Starting local server at http://localhost:8000/"
Write-Output "Local server ready at http://localhost:8000/"

while ($listener.IsListening) {
    $context = $listener.GetContext()
    $relativePath = [Uri]::UnescapeDataString($context.Request.Url.AbsolutePath.TrimStart("/"))

    if ([string]::IsNullOrWhiteSpace($relativePath)) {
        $relativePath = "src/index.html"
    } elseif ($relativePath.EndsWith("/")) {
        $relativePath += "index.html"
    }

    $filePath = [IO.Path]::GetFullPath((Join-Path $root $relativePath))
    $rootPrefix = $root + [IO.Path]::DirectorySeparatorChar

    if (-not $filePath.StartsWith($rootPrefix, [StringComparison]::OrdinalIgnoreCase)) {
        $context.Response.StatusCode = 403
    } elseif (-not (Test-Path -LiteralPath $filePath -PathType Leaf)) {
        $context.Response.StatusCode = 404
    } else {
        $contentType = switch ([IO.Path]::GetExtension($filePath).ToLowerInvariant()) {
            ".html" { "text/html; charset=utf-8" }
            ".csv" { "text/csv; charset=utf-8" }
            ".css" { "text/css; charset=utf-8" }
            ".js" { "text/javascript; charset=utf-8" }
            default { "application/octet-stream" }
        }
        $bytes = [IO.File]::ReadAllBytes($filePath)
        $context.Response.StatusCode = 200
        $context.Response.ContentType = $contentType
        $context.Response.OutputStream.Write($bytes, 0, $bytes.Length)
    }

    $context.Response.Close()
}
