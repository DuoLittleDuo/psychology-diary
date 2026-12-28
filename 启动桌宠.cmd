@echo off
setlocal
set "fx=%WINDIR%\Microsoft.NET\Framework\v4.0.30319"
set "bin=%TEMP%\XiaoQiuDiaryPet-%RANDOM%-%RANDOM%.exe"
"%fx%\csc.exe" /nologo /codepage:65001 /target:winexe /out:"%bin%" /r:"%fx%\WPF\PresentationCore.dll" /r:"%fx%\WPF\PresentationFramework.dll" /r:"%fx%\WPF\WindowsBase.dll" /r:"%fx%\System.Xaml.dll" "%~dp0DesktopPet.cs"
if errorlevel 1 (
  if not "%~1"=="--check" pause
  exit /b 1
)
if "%~1"=="--check" (
  start "" /wait "%bin%" "%~dp0." --check
) else (
  start "" "%bin%" "%~dp0."
)
