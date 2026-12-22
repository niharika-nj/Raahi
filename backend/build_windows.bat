@echo off
REM ============================================================================
REM RAAHI: Build & Run Pure C Backend on Windows (MinGW-w64 GCC)
REM ============================================================================
cd /d "%~dp0"
echo [RAAHI] Compiling pure C backend with Winsock2...
gcc -std=c11 -O2 -Wall -Wextra -o raahi_server.exe main.c server.c json_handler.c file_manager.c train.c seat.c passenger.c waiting_list.c booking.c search_sort.c -lws2_32
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Compilation failed. Ensure MinGW-w64 GCC is installed and on PATH.
    pause
    exit /b 1
)
echo [RAAHI] Build succeeded! Starting server at http://localhost:8080 ...
raahi_server.exe 8080
