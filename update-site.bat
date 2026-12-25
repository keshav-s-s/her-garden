@echo off
cd /d "%~dp0"
echo Syncing with GitHub...
git pull --rebase origin main
echo Staging changes...
git add -A
git commit -m "Update garden photo"
echo Pushing to GitHub Pages...
git push origin main
echo.
echo Done! Your live link will update in ~30 seconds:
echo https://keshav-s-s.github.io/her-garden/
pause
