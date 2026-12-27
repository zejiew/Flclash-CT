@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 正在启动 FL Clash 网络规则快速编辑器...
echo 如未自动弹出浏览器，请手动访问终端中显示的 http://127.0.0.1:... 地址
echo 关闭此窗口将停止本地编辑服务。
echo.
node server.js --open
if errorlevel 1 (
  echo.
  echo 启动失败，请确认已安装 Node.js。
  pause
)
