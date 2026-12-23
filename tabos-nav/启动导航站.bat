@echo off
chcp 65001 >nul
title Mac OS 苹果液态玻璃桌面导航
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1" -Port 8680 -OpenBrowser
