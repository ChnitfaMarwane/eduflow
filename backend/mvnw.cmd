@echo off
setlocal enabledelayedexpansion

set "SCRIPT_DIR=%~dp0"
set "PROPS_FILE=%SCRIPT_DIR%.mvn\wrapper\maven-wrapper.properties"

for /f "tokens=1,* delims==" %%A in ('findstr /B "distributionUrl=" "%PROPS_FILE%"') do set "DIST_URL=%%B"

set "MVN_VERSION=3.9.9"
set "CACHE_DIR=%USERPROFILE%\.m2\wrapper\dists\apache-maven-%MVN_VERSION%"
set "ZIP_PATH=%CACHE_DIR%\apache-maven-%MVN_VERSION%-bin.zip"
set "MVN_CMD=%CACHE_DIR%\apache-maven-%MVN_VERSION%\bin\mvn.cmd"

if not exist "%MVN_CMD%" (
  echo Downloading Apache Maven %MVN_VERSION%...
  if not exist "%CACHE_DIR%" mkdir "%CACHE_DIR%"
  powershell -NoProfile -ExecutionPolicy Bypass -Command ^
    "[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -Uri '%DIST_URL%' -OutFile '%ZIP_PATH%'; Expand-Archive -Path '%ZIP_PATH%' -DestinationPath '%CACHE_DIR%' -Force; Remove-Item '%ZIP_PATH%' -Force"
  if errorlevel 1 (
    echo ERROR: Failed to download or extract Apache Maven %MVN_VERSION%.
    exit /b 1
  )
)

call "%MVN_CMD%" %*
exit /b %ERRORLEVEL%
