@echo off
title Cap nhat code len GitHub - tro-ly-GV
set REPO_URL=https://github.com/anhkiet5460/tro-ly-GV.git
where git >nul 2>nul
if %errorlevel% neq 0 (
  echo [Thong bao] May chua cai Git CLI -> Chuyen sang cong cu dong bo Python API!
  python "%~dp0sync_github.py"
  pause
  exit /b %errorlevel%
)

if not exist ".git" (
  git init
  git branch -M main
  git remote add origin %REPO_URL%
) else (
  git remote set-url origin %REPO_URL%
)

git add .
git commit -m "Cap nhat ung dung Tro ly Giao vien"
git push -u origin main
echo Hoan tat! Doi ~1-2 phut roi nhan Ctrl+F5 tai https://anhkiet5460.github.io/tro-ly-GV/
pause
