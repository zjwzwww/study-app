@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ============================================
echo   日英双赛道综合学习软件 - PC 网页版启动中...
echo   启动后将自动在浏览器打开 http://localhost:5173
echo   关闭本窗口即可停止服务
echo ============================================
start "" cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:5173"
call npm.cmd run dev
pause
