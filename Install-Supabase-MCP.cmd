@echo off
setlocal DisableDelayedExpansion
set "SERVER=supabase"
set "ENDPOINT=https://mcp.supabase.com/mcp?project_ref=zwbgguwrppnxqnlopcpi&features=docs%%2Caccount%%2Cdatabase%%2Cdebugging%%2Cdevelopment%%2Cfunctions%%2Cbranching%%2Cfeedback%%2Cnotebooks"
set "CLI=C:\nvm4w\nodejs\node_modules\@openai\codex\node_modules\@openai\codex-win32-x64\vendor\x86_64-pc-windows-msvc\bin\codex.exe"
if exist "%CLI%" goto ready
set "CLI=codex.cmd"
where codex.cmd >nul 2>&1
if errorlevel 1 (
  echo Codex CLI was not found on PATH. Install Codex CLI and reopen this file.
  goto failed
)
:ready
if /i "%~1"=="--check" goto check
echo Connecting MiniGiggles to Supabase project zwbgguwrppnxqnlopcpi.
call "%CLI%" mcp get "%SERVER%" >nul 2>&1
if not errorlevel 1 goto existing
call "%CLI%" mcp add "%SERVER%" --url "%%ENDPOINT%%"
if errorlevel 1 goto failed
goto verify
:existing
set "CURRENT_URL="
for /f "tokens=1,2" %%A in ('call "%CLI%" mcp get "%SERVER%"') do if "%%A"=="url:" set "CURRENT_URL=%%B"
if not "%CURRENT_URL%"=="%ENDPOINT%" (
  echo Existing server has a different URL. No settings changed.
  goto failed
)
:verify
call "%CLI%" mcp get "%SERVER%" | findstr /L /C:"enabled: true" >nul
if errorlevel 1 (
  echo Enable supabase in Codex Settings before continuing.
  goto failed
)
call "%CLI%" mcp list | findstr /I /C:"supabase" | findstr /I /C:"OAuth" >nul
if not errorlevel 1 goto done
call "%CLI%" mcp login "%SERVER%"
if errorlevel 1 goto failed
:done
call "%CLI%" mcp list | findstr /I /C:"supabase"
echo Restart Codex and check /mcp for supabase.
pause
exit /b 0
:failed
echo Setup could not finish. Review the message above.
pause
exit /b 1
:check
call "%CLI%" mcp get "%SERVER%"
exit /b %errorlevel%

