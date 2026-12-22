# RAAHI — Railway Reservation and Waiting List Management System Using C Programming

**Tagline:** *Every journey has a better way.*

RAAHI is a Data Structures and Applications mini project featuring a **pure C11 HTTP/JSON backend** (using Winsock2 on Windows and POSIX sockets on Linux/macOS) paired with a responsive **HTML5, CSS3, and Vanilla JavaScript** frontend supporting both **Light Mode** and **Dark Mode**.

---

## Project Structure

```text
RAAHI/
├── backend/
│   ├── main.c             # Entry point, data initialization, server startup
│   ├── models.h           # Core C structs (Train, Station, Seat, Passenger, Reservation, WaitingNode, Cancellation, LinkedList)
│   ├── server.c / .h      # Winsock2 / POSIX HTTP/1.1 + JSON API & static file server
│   ├── file_manager.c/.h  # Binary .dat persistence & Indian Railways reference seed data
│   ├── train.c / .h       # Train/station queries, route matching, seat counting, admin CRUD
│   ├── booking.c / .h     # Booking, PNR generation, duplicate guard, seat allocation, cancellation, Linked List
│   ├── waiting_list.c/.h  # FIFO Waiting List Queue (enqueue, dequeue, auto-promotion)
│   ├── search_sort.c / .h # Linear Search, Binary Search, Bubble Sort, Selection Sort
│   ├── json_handler.c/.h  # Dynamic JSON buffer & parser
│   └── Makefile
├── frontend/
│   ├── index.html         # Single-page application shell & all 16 sections
│   ├── styles.css         # Dual-theme design system (Light & Dark CSS tokens)
│   ├── app.js             # API client, booking/cancellation/PNR/seat workflows
│   ├── network-map.js     # Interactive SVG India Railway Network Map
│   ├── ds-lab.js          # Interactive Data Structures Lab & Algorithm Explorer
│   ├── report-data.js     # 23-chapter Project Report & Live Testing Centre
│   └── assets/favicon.svg
└── data/                  # Binary .dat files created at runtime
```

---

## Windows Setup & Execution

### 1. Install GCC (MinGW-w64 / WinLibs)
If `gcc` is not already installed, install WinLibs via `winget`:
```powershell
winget install -e --id BrechtSanders.WinLibs.POSIX.UCRT
```
Or ensure `gcc.exe` is in your system `PATH` (for example `C:\Users\<you>\tools\mingw64\bin`).

### 2. Compile the C Backend
Open PowerShell in `RAAHI\backend`:
```powershell
cd C:\Users\nihar\.gemini\antigravity\scratch\RAAHI\backend
gcc -Wall -Wextra -O2 -std=c11 -I. main.c server.c file_manager.c train.c booking.c waiting_list.c search_sort.c json_handler.c -o raahi_server.exe -lws2_32
```

### 3. Start the RAAHI Server
Run the compiled C server from `RAAHI\backend`:
```powershell
.\raahi_server.exe 8080 ..\data ..\frontend
```
The C server serves both the REST API (`/api/*`) and the frontend (`index.html`) on **`http://localhost:8080`**.

### 4. Open in Browser
Visit **`http://localhost:8080`** in Chrome, Edge, or Firefox.

### 5. Stop the Server
Press `Ctrl + C` in the terminal running `raahi_server.exe`. All reservations, waiting-list queues, cancellations, and train edits are automatically saved in `RAAHI\data\*.dat` and reload when you restart.

### Optional: Separate Frontend Server
If you host `frontend/` separately (e.g. VS Code Live Server or Vercel), set `window.RAAHI_API_BASE = "http://localhost:8080"` before `app.js` loads. Note that static hosts like Vercel cannot run a persistent native C executable; the C backend must run on a local machine or a VPS/container that compiles and runs `raahi_server`.

---

## Authenticity & Academic Disclaimer
- Static train numbers, station codes, and reference schedules are based on public Indian Railways enquiry references (`https://enquiry.indianrail.gov.in/`).
- All seat inventories, fares, PNR numbers, bookings, cancellations, and FIFO waiting-list positions are **simulated locally** for academic demonstration. RAAHI is not an official IRCTC or Indian Railways portal.
