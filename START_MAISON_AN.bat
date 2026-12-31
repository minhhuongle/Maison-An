@echo off
setlocal DisableDelayedExpansion
pushd "%~dp0" || exit /b 1
where node >nul 2>&1 || (echo Can cai Node.js 22 & pause & exit /b 1)
node server/scripts/local-first.mjs --open
set "result=%errorlevel%"
popd
if not "%result%"=="0" pause
exit /b %result%
