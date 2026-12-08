@echo off
title Tro Ly Giang Day Ca Nhan - Local Server
echo Dang khoi dong may chu cuc bo tai http://localhost:8080 ...
start "" "http://localhost:8080"
python -m http.server 8080
pause
