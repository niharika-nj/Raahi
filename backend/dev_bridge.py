"""
RAAHI Local Development Bridge (Python HTTP Server)
---------------------------------------------------
Used ONLY when Windows Application Control blocks executing the compiled
C backend (raahi_server.exe). Mirrors the exact REST/JSON API contract of
backend/server.c and serves frontend/ + backend/*.c source files on port 8080.
"""
import json
import os
import mimetypes
from datetime import datetime
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import urlparse, parse_qs

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FRONTEND_DIR = os.path.join(ROOT_DIR, "frontend")
BACKEND_DIR = os.path.join(ROOT_DIR, "backend")
DATA_DIR = os.path.join(ROOT_DIR, "data")
STATE_FILE = os.path.join(DATA_DIR, "bridge_state.json")

os.makedirs(DATA_DIR, exist_ok=True)


def now_ts():
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def build_seed_state(with_demo_bookings=False):
    stations = [
        {"id": 1, "code": "NDLS", "name": "New Delhi", "state": "Delhi", "mapX": 370, "mapY": 165},
        {"id": 2, "code": "AGC", "name": "Agra Cantt", "state": "Uttar Pradesh", "mapX": 395, "mapY": 205},
        {"id": 3, "code": "JP", "name": "Jaipur Jn", "state": "Rajasthan", "mapX": 315, "mapY": 215},
        {"id": 4, "code": "KOTA", "name": "Kota Jn", "state": "Rajasthan", "mapX": 325, "mapY": 265},
        {"id": 5, "code": "BPL", "name": "Bhopal Jn", "state": "Madhya Pradesh", "mapX": 395, "mapY": 315},
        {"id": 6, "code": "CNB", "name": "Kanpur Central", "state": "Uttar Pradesh", "mapX": 465, "mapY": 215},
        {"id": 7, "code": "PRYJ", "name": "Prayagraj Jn", "state": "Uttar Pradesh", "mapX": 515, "mapY": 235},
        {"id": 8, "code": "PNBE", "name": "Patna Jn", "state": "Bihar", "mapX": 605, "mapY": 225},
        {"id": 9, "code": "HWH", "name": "Howrah Jn", "state": "West Bengal", "mapX": 685, "mapY": 305},
        {"id": 10, "code": "ADI", "name": "Ahmedabad Jn", "state": "Gujarat", "mapX": 225, "mapY": 305},
        {"id": 11, "code": "BRC", "name": "Vadodara Jn", "state": "Gujarat", "mapX": 245, "mapY": 340},
        {"id": 12, "code": "MMCT", "name": "Mumbai Central", "state": "Maharashtra", "mapX": 242, "mapY": 415},
        {"id": 13, "code": "CSMT", "name": "Mumbai CSMT", "state": "Maharashtra", "mapX": 252, "mapY": 425},
        {"id": 14, "code": "PUNE", "name": "Pune Jn", "state": "Maharashtra", "mapX": 282, "mapY": 445},
        {"id": 15, "code": "NGP", "name": "Nagpur Jn", "state": "Maharashtra", "mapX": 440, "mapY": 370},
        {"id": 16, "code": "SC", "name": "Secunderabad Jn", "state": "Telangana", "mapX": 420, "mapY": 455},
        {"id": 17, "code": "SBC", "name": "KSR Bengaluru", "state": "Karnataka", "mapX": 375, "mapY": 555},
        {"id": 18, "code": "MAS", "name": "MGR Chennai Central", "state": "Tamil Nadu", "mapX": 470, "mapY": 545},
        {"id": 19, "code": "BSB", "name": "Varanasi Jn", "state": "Uttar Pradesh", "mapX": 545, "mapY": 230},
        {"id": 20, "code": "NZM", "name": "Hazrat Nizamuddin", "state": "Delhi", "mapX": 378, "mapY": 175},
    ]

    def stop(code, name, arr, dep, halt, dist, day):
        return {
            "stationCode": code, "stationName": name,
            "arrivalTime": arr, "departureTime": dep,
            "haltMinutes": halt, "distanceKm": dist, "dayNumber": day
        }

    def cls(code, label, total, fare):
        return {"code": code, "label": label, "totalSeats": total, "baseFare": fare}

    trains = [
        {
            "id": 1, "trainNumber": 12951, "trainName": "Mumbai Central - New Delhi Rajdhani Express",
            "trainType": "Rajdhani", "sourceCode": "MMCT", "sourceName": "Mumbai Central",
            "destCode": "NDLS", "destName": "New Delhi", "departureTime": "17:00", "arrivalTime": "08:32",
            "duration": "15h 32m", "distanceKm": 1386, "runningDays": "Daily",
            "sourceUrl": "https://enquiry.indianrail.gov.in/", "lastVerified": "2026-12-20", "isDemoData": False,
            "stops": [
                stop("MMCT", "Mumbai Central", "--", "17:00", 0, 0, 1),
                stop("BRC", "Vadodara Jn", "21:06", "21:16", 10, 393, 1),
                stop("KOTA", "Kota Jn", "03:15", "03:25", 10, 920, 2),
                stop("NDLS", "New Delhi", "08:32", "--", 0, 1386, 2),
            ],
            "classes": [cls("3A", "AC 3 Tier", 16, 2085), cls("2A", "AC 2 Tier", 8, 2945), cls("1A", "AC First Class", 4, 4950)]
        },
        {
            "id": 2, "trainNumber": 12002, "trainName": "New Delhi - Bhopal Shatabdi Express",
            "trainType": "Shatabdi", "sourceCode": "NDLS", "sourceName": "New Delhi",
            "destCode": "BPL", "destName": "Bhopal Jn", "departureTime": "06:00", "arrivalTime": "14:25",
            "duration": "08h 25m", "distanceKm": 701, "runningDays": "Daily",
            "sourceUrl": "https://enquiry.indianrail.gov.in/", "lastVerified": "2026-12-20", "isDemoData": False,
            "stops": [
                stop("NDLS", "New Delhi", "--", "06:00", 0, 0, 1),
                stop("AGC", "Agra Cantt", "07:50", "07:55", 5, 195, 1),
                stop("BPL", "Bhopal Jn", "14:25", "--", 0, 701, 1),
            ],
            "classes": [cls("CC", "AC Chair Car", 16, 1340), cls("1A", "Executive Class", 4, 2490)]
        },
        {
            "id": 3, "trainNumber": 12301, "trainName": "Howrah - New Delhi Rajdhani Express",
            "trainType": "Rajdhani", "sourceCode": "HWH", "sourceName": "Howrah Jn",
            "destCode": "NDLS", "destName": "New Delhi", "departureTime": "16:50", "arrivalTime": "10:05",
            "duration": "17h 15m", "distanceKm": 1447, "runningDays": "Mon,Tue,Wed,Thu,Sat,Sun",
            "sourceUrl": "https://enquiry.indianrail.gov.in/", "lastVerified": "2026-12-20", "isDemoData": False,
            "stops": [
                stop("HWH", "Howrah Jn", "--", "16:50", 0, 0, 1),
                stop("PNBE", "Patna Jn", "23:45", "23:55", 10, 532, 1),
                stop("PRYJ", "Prayagraj Jn", "04:43", "04:45", 2, 813, 2),
                stop("CNB", "Kanpur Central", "06:35", "06:40", 5, 1007, 2),
                stop("NDLS", "New Delhi", "10:05", "--", 0, 1447, 2),
            ],
            "classes": [cls("3A", "AC 3 Tier", 16, 2245), cls("2A", "AC 2 Tier", 8, 3150), cls("1A", "AC First Class", 4, 5240)]
        },
        {
            "id": 4, "trainNumber": 12627, "trainName": "Karnataka Superfast Express",
            "trainType": "Superfast", "sourceCode": "SBC", "sourceName": "KSR Bengaluru",
            "destCode": "NDLS", "destName": "New Delhi", "departureTime": "19:20", "arrivalTime": "09:00",
            "duration": "37h 40m", "distanceKm": 2406, "runningDays": "Daily",
            "sourceUrl": "https://enquiry.indianrail.gov.in/", "lastVerified": "2026-12-20", "isDemoData": False,
            "stops": [
                stop("SBC", "KSR Bengaluru", "--", "19:20", 0, 0, 1),
                stop("PUNE", "Pune Jn", "14:15", "14:25", 10, 1020, 2),
                stop("NGP", "Nagpur Jn", "01:05", "01:15", 10, 1525, 3),
                stop("BPL", "Bhopal Jn", "05:30", "05:35", 5, 1705, 3),
                stop("AGC", "Agra Cantt", "06:40", "06:45", 5, 2211, 3),
                stop("NDLS", "New Delhi", "09:00", "--", 0, 2406, 3),
            ],
            "classes": [cls("SL", "Sleeper Class", 16, 895), cls("3A", "AC 3 Tier", 16, 2320), cls("2A", "AC 2 Tier", 8, 3360)]
        },
        {
            "id": 5, "trainNumber": 12621, "trainName": "Tamil Nadu Superfast Express",
            "trainType": "Superfast", "sourceCode": "MAS", "sourceName": "MGR Chennai Central",
            "destCode": "NDLS", "destName": "New Delhi", "departureTime": "22:00", "arrivalTime": "06:30",
            "duration": "32h 30m", "distanceKm": 2182, "runningDays": "Daily",
            "sourceUrl": "https://enquiry.indianrail.gov.in/", "lastVerified": "2026-12-20", "isDemoData": False,
            "stops": [
                stop("MAS", "MGR Chennai Central", "--", "22:00", 0, 0, 1),
                stop("NGP", "Nagpur Jn", "14:05", "14:15", 10, 1094, 2),
                stop("BPL", "Bhopal Jn", "19:50", "19:55", 5, 1481, 2),
                stop("AGC", "Agra Cantt", "03:45", "03:50", 5, 1987, 3),
                stop("NDLS", "New Delhi", "06:30", "--", 0, 2182, 3),
            ],
            "classes": [cls("SL", "Sleeper Class", 16, 840), cls("3A", "AC 3 Tier", 16, 2190), cls("2A", "AC 2 Tier", 8, 3165), cls("1A", "AC First Class", 4, 5350)]
        },
        {
            "id": 6, "trainNumber": 12859, "trainName": "Gitanjali Superfast Express",
            "trainType": "Superfast", "sourceCode": "CSMT", "sourceName": "Mumbai CSMT",
            "destCode": "HWH", "destName": "Howrah Jn", "departureTime": "06:00", "arrivalTime": "12:55",
            "duration": "30h 55m", "distanceKm": 1968, "runningDays": "Daily",
            "sourceUrl": "https://enquiry.indianrail.gov.in/", "lastVerified": "2026-12-20", "isDemoData": False,
            "stops": [
                stop("CSMT", "Mumbai CSMT", "--", "06:00", 0, 0, 1),
                stop("PUNE", "Pune Jn", "09:20", "09:25", 5, 192, 1),
                stop("NGP", "Nagpur Jn", "19:00", "19:10", 10, 837, 1),
                stop("HWH", "Howrah Jn", "12:55", "--", 0, 1968, 2),
            ],
            "classes": [cls("SL", "Sleeper Class", 16, 785), cls("3A", "AC 3 Tier", 16, 2040), cls("2A", "AC 2 Tier", 8, 2945)]
        },
        {
            "id": 7, "trainNumber": 22691, "trainName": "KSR Bengaluru - Hazrat Nizamuddin Rajdhani",
            "trainType": "Rajdhani", "sourceCode": "SBC", "sourceName": "KSR Bengaluru",
            "destCode": "NDLS", "destName": "New Delhi", "departureTime": "20:00", "arrivalTime": "05:30",
            "duration": "33h 30m", "distanceKm": 2365, "runningDays": "Daily",
            "sourceUrl": "https://enquiry.indianrail.gov.in/", "lastVerified": "2026-12-20", "isDemoData": False,
            "stops": [
                stop("SBC", "KSR Bengaluru", "--", "20:00", 0, 0, 1),
                stop("SC", "Secunderabad Jn", "07:20", "07:30", 10, 680, 2),
                stop("NGP", "Nagpur Jn", "16:20", "16:25", 5, 1265, 2),
                stop("BPL", "Bhopal Jn", "21:45", "21:55", 10, 1654, 2),
                stop("NDLS", "New Delhi", "05:30", "--", 0, 2365, 3),
            ],
            "classes": [cls("3A", "AC 3 Tier", 16, 2890), cls("2A", "AC 2 Tier", 8, 4050), cls("1A", "AC First Class", 4, 6750)]
        },
        {
            "id": 8, "trainNumber": 12957, "trainName": "Swarna Jayanti Rajdhani Express",
            "trainType": "Rajdhani", "sourceCode": "ADI", "sourceName": "Ahmedabad Jn",
            "destCode": "NDLS", "destName": "New Delhi", "departureTime": "19:05", "arrivalTime": "07:30",
            "duration": "12h 25m", "distanceKm": 934, "runningDays": "Daily",
            "sourceUrl": "https://enquiry.indianrail.gov.in/", "lastVerified": "2026-12-20", "isDemoData": False,
            "stops": [
                stop("ADI", "Ahmedabad Jn", "--", "19:05", 0, 0, 1),
                stop("JP", "Jaipur Jn", "02:45", "02:55", 10, 625, 2),
                stop("NDLS", "New Delhi", "07:30", "--", 0, 934, 2),
            ],
            "classes": [cls("3A", "AC 3 Tier", 16, 1890), cls("2A", "AC 2 Tier", 8, 2650), cls("1A", "AC First Class", 4, 4410)]
        },
        {
            "id": 9, "trainNumber": 22436, "trainName": "New Delhi - Varanasi Vande Bharat Express",
            "trainType": "Vande Bharat", "sourceCode": "NDLS", "sourceName": "New Delhi",
            "destCode": "BSB", "destName": "Varanasi Jn", "departureTime": "06:00", "arrivalTime": "14:00",
            "duration": "08h 00m", "distanceKm": 771, "runningDays": "Mon,Tue,Wed,Fri,Sat,Sun",
            "sourceUrl": "https://enquiry.indianrail.gov.in/", "lastVerified": "2026-12-23", "isDemoData": False,
            "stops": [
                stop("NDLS", "New Delhi", "--", "06:00", 0, 0, 1),
                stop("CNB", "Kanpur Central", "10:08", "10:10", 2, 441, 1),
                stop("PRYJ", "Prayagraj Jn", "12:08", "12:10", 2, 636, 1),
                stop("BSB", "Varanasi Jn", "14:00", "--", 0, 771, 1),
            ],
            "classes": [cls("CC", "AC Chair Car", 16, 1805), cls("1A", "Executive Class", 4, 3355)]
        },
        {
            "id": 10, "trainNumber": 12050, "trainName": "Gatimaan Express",
            "trainType": "Shatabdi", "sourceCode": "NZM", "sourceName": "Hazrat Nizamuddin",
            "destCode": "AGC", "destName": "Agra Cantt", "departureTime": "08:10", "arrivalTime": "09:50",
            "duration": "01h 40m", "distanceKm": 187, "runningDays": "Mon,Tue,Wed,Thu,Sat,Sun",
            "sourceUrl": "https://enquiry.indianrail.gov.in/", "lastVerified": "2026-12-23", "isDemoData": False,
            "stops": [
                stop("NZM", "Hazrat Nizamuddin", "--", "08:10", 0, 0, 1),
                stop("AGC", "Agra Cantt", "09:50", "--", 0, 187, 1),
            ],
            "classes": [cls("CC", "AC Chair Car", 16, 755), cls("1A", "Executive Chair Car", 4, 1485)]
        },
    ]

    seats = []
    berths_sl = ["LB", "MB", "UB", "LB", "MB", "UB", "SL", "SU"]
    berths_2a = ["LB", "UB", "LB", "UB", "SL", "SU"]
    berths_1a = ["LB", "UB"]
    berths_cc = ["WS", "MS", "AS", "AS", "WS"]
    prefix_map = {"SL": "S", "3A": "B", "2A": "A", "1A": "H", "CC": "C"}

    for tr in trains:
        for c in tr["classes"]:
            code = c["code"]
            for snum in range(1, c["totalSeats"] + 1):
                coach = f"{prefix_map.get(code, 'S')}{((snum - 1) // 16) + 1}"
                if code == "CC":
                    berth = berths_cc[(snum - 1) % 5]
                elif code == "1A":
                    berth = berths_1a[(snum - 1) % 2]
                elif code == "2A":
                    berth = berths_2a[(snum - 1) % 6]
                else:
                    berth = berths_sl[(snum - 1) % 8]
                seats.append({
                    "trainNumber": tr["trainNumber"], "classCode": code, "coach": coach,
                    "seatNumber": snum, "berthType": berth, "isBooked": False,
                    "pnr": 0, "passengerName": ""
                })

    sample_names = ["Aarav Sharma", "Priya Nair", "Rohan Kulkarni", "Ananya Iyer", "Vikramaditya Rao", "Meera Deshmukh"]
    sample_ages = [29, 26, 34, 24, 41, 31]
    sample_genders = ["Male", "Female", "Male", "Female", "Male", "Female"]
    ts = now_ts()
    passengers, reservations, waiting_list, activity = [], [], [], []

    if with_demo_bookings:
        for i in range(6):
            pid = 1001 + i
            pnr = 45218010 + i
            passengers.append({"passengerId": pid, "name": sample_names[i], "age": sample_ages[i], "gender": sample_genders[i]})
            if i < 4:
                for st in seats:
                    if st["trainNumber"] == 12951 and st["classCode"] == "1A" and st["seatNumber"] == i + 1:
                        st["isBooked"] = True
                        st["pnr"] = pnr
                        st["passengerName"] = sample_names[i]
                        break
                reservations.append({
                    "pnr": pnr, "bookingId": 7001 + i, "trainNumber": 12951,
                    "trainName": "Mumbai Central - New Delhi Rajdhani Express",
                    "sourceCode": "MMCT", "destCode": "NDLS", "journeyDate": "2026-12-28",
                    "classCode": "1A", "passengerId": pid, "passengerName": sample_names[i],
                    "passengerAge": sample_ages[i], "passengerGender": sample_genders[i],
                    "berthPref": "LB" if i % 2 == 0 else "UB", "coach": "H1", "seatNumber": i + 1,
                    "berthAllocated": "LB" if i % 2 == 0 else "UB", "status": "CNF",
                    "wlCategory": "NONE", "initialWlPos": 0, "currentWlPos": 0, "fare": 4950,
                    "bookedAt": ts, "updatedAt": ts
                })
            else:
                wl_pos = (i - 4) + 1
                reservations.append({
                    "pnr": pnr, "bookingId": 7001 + i, "trainNumber": 12951,
                    "trainName": "Mumbai Central - New Delhi Rajdhani Express",
                    "sourceCode": "MMCT", "destCode": "NDLS", "journeyDate": "2026-12-28",
                    "classCode": "1A", "passengerId": pid, "passengerName": sample_names[i],
                    "passengerAge": sample_ages[i], "passengerGender": sample_genders[i],
                    "berthPref": "LB" if i % 2 == 0 else "UB", "coach": "WL", "seatNumber": 0,
                    "berthAllocated": f"GNWL {wl_pos}", "status": "WL",
                    "wlCategory": "GNWL", "initialWlPos": wl_pos, "currentWlPos": wl_pos, "fare": 4950,
                    "bookedAt": ts, "updatedAt": ts
                })
                waiting_list.append({
                    "pnr": pnr, "trainNumber": 12951, "classCode": "1A", "journeyDate": "2026-12-28",
                    "passengerId": pid, "passengerName": sample_names[i], "wlCategory": "GNWL",
                    "initialPosition": wl_pos, "currentPosition": wl_pos, "enqueuedAt": ts
                })

        activity = [
            {"id": 1, "timestamp": ts, "eventType": "BOOKING", "trainNumber": 12951, "pnr": 45218010, "status": "CNF", "description": "Demo simulation: CNF H1/1 for Aarav Sharma"},
            {"id": 2, "timestamp": ts, "eventType": "BOOKING", "trainNumber": 12951, "pnr": 45218014, "status": "WL", "description": "Demo simulation: Vikramaditya Rao added to GNWL #1 (1A full)"},
            {"id": 3, "timestamp": ts, "eventType": "BOOKING", "trainNumber": 12951, "pnr": 45218015, "status": "WL", "description": "Demo simulation: Meera Deshmukh added to GNWL #2 (1A full)"},
        ]
    else:
        activity = [
            {"id": 1, "timestamp": ts, "eventType": "TRAIN_UPDATE", "trainNumber": 0, "pnr": 0, "status": "INFO", "description": "System initialized with clean reference schedules (no demo bookings loaded)."}
        ]

    return {
        "stations": stations, "trains": trains, "seats": seats,
        "passengers": passengers, "reservations": reservations,
        "waiting_list": waiting_list, "cancellations": [], "activity": activity
    }


def load_state():
    if os.path.exists(STATE_FILE):
        with open(STATE_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    st = build_seed_state()
    save_state(st)
    return st


def save_state(st):
    with open(STATE_FILE, "w", encoding="utf-8") as f:
        json.dump(st, f, indent=2)


STATE = load_state()


def enrich_train(tr):
    out = dict(tr)
    avail_total = 0
    enriched_classes = []
    for c in tr["classes"]:
        avail = sum(1 for s in STATE["seats"] if s["trainNumber"] == tr["trainNumber"] and s["classCode"] == c["code"] and not s["isBooked"])
        avail_total += avail
        c_copy = dict(c)
        c_copy["availableSeats"] = avail
        enriched_classes.append(c_copy)
    out["classes"] = enriched_classes
    out["availableSeats"] = avail_total
    return out


class RaahiHandler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        pass

    def _send_json(self, code, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()
        self.wfile.write(body)

    def _read_json(self):
        length = int(self.headers.get("Content-Length", 0))
        if length <= 0:
            return {}
        raw = self.rfile.read(length).decode("utf-8", errors="replace")
        try:
            data = json.loads(raw)
            return data if isinstance(data, dict) else {}
        except Exception:
            return None

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path
        qs = parse_qs(parsed.query)

        if not path.startswith("/api/"):
            rel = "index.html" if path in ("/", "") else path.lstrip("/")
            if ".." in rel:
                self.send_error(403)
                return
            fpath = os.path.join(FRONTEND_DIR, rel)
            if not os.path.isfile(fpath):
                fpath = os.path.join(FRONTEND_DIR, "index.html")
            mime, _ = mimetypes.guess_type(fpath)
            with open(fpath, "rb") as f:
                data = f.read()
            self.send_response(200)
            self.send_header("Content-Type", mime or "application/octet-stream")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return

        if path == "/api/health":
            self._send_json(200, {"ok": True, "service": "RAAHI Local Bridge (C API Mirror)", "version": "1.0.0"})
            return

        if path == "/api/admin/internal":
            occupancy = []
            total_rev = 0
            for tr in STATE["trains"]:
                for c in tr["classes"]:
                    total = c["totalSeats"]
                    booked = sum(1 for s in STATE["seats"] if s["trainNumber"] == tr["trainNumber"] and s["classCode"] == c["code"] and s["isBooked"])
                    rev = booked * c["baseFare"]
                    total_rev += rev
                    occupancy.append({
                        "trainNumber": tr["trainNumber"],
                        "trainName": tr["trainName"],
                        "classCode": c["code"],
                        "booked": booked,
                        "total": total,
                        "pct": round((booked / total) * 100) if total else 0,
                        "revenue": rev
                    })
            self._send_json(200, {
                "ok": True,
                "simulatedRevenue": total_rev,
                "passengers": STATE["passengers"],
                "cancellations": list(reversed(STATE["cancellations"])),
                "occupancy": occupancy,
                "storage": {
                    "trains": len(STATE["trains"]),
                    "stations": len(STATE["stations"]),
                    "seats": len(STATE["seats"]),
                    "passengers": len(STATE["passengers"]),
                    "reservations": len(STATE["reservations"]),
                    "waiting_list": len(STATE["waiting_list"]),
                    "cancellations": len(STATE["cancellations"]),
                    "activity": len(STATE["activity"])
                }
            })
            return

        if path in ("/api/stats", "/api/admin/dashboard"):
            avail = sum(1 for s in STATE["seats"] if not s["isBooked"])
            cnf = sum(1 for r in STATE["reservations"] if r["status"] == "CNF")
            wl = sum(1 for r in STATE["reservations"] if r["status"] == "WL")
            can = sum(1 for r in STATE["reservations"] if r["status"] == "CAN")
            self._send_json(200, {
                "ok": True,
                "totalTrains": len(STATE["trains"]),
                "availableSeats": avail,
                "confirmedBookings": cnf,
                "waitingListCount": wl,
                "cancelledTickets": can,
                "totalPassengers": len(STATE["passengers"]),
                "totalStations": len(STATE["stations"]),
            })
            return

        if path == "/api/stations":
            self._send_json(200, {"ok": True, "stations": STATE["stations"]})
            return

        if path == "/api/trains":
            trains = [enrich_train(t) for t in STATE["trains"]]
            sort_by = qs.get("sort", [""])[0]
            if sort_by == "number":
                trains.sort(key=lambda x: x["trainNumber"])
            elif sort_by == "name":
                trains.sort(key=lambda x: x["trainName"])
            elif sort_by == "departure":
                trains.sort(key=lambda x: x["departureTime"])
            elif sort_by == "distance":
                trains.sort(key=lambda x: x["distanceKm"])
            self._send_json(200, {"ok": True, "trains": trains})
            return

        if path == "/api/trains/search":
            frm = qs.get("from", [""])[0].lower()
            to = qs.get("to", [""])[0].lower()
            q = qs.get("q", [""])[0].lower()
            cls_f = qs.get("class", [""])[0]
            res = []
            for t in STATE["trains"]:
                if frm or to:
                    f_idx = next((i for i, s in enumerate(t["stops"]) if frm in s["stationCode"].lower() or frm in s["stationName"].lower()), -1) if frm else 0
                    t_idx = next((i for i, s in enumerate(t["stops"]) if to in s["stationCode"].lower() or to in s["stationName"].lower()), -1) if to else len(t["stops"])
                    if f_idx == -1 or t_idx == -1 or (frm and to and f_idx >= t_idx):
                        continue
                if q and q not in str(t["trainNumber"]) and q not in t["trainName"].lower() and q not in t["sourceName"].lower() and q not in t["destName"].lower():
                    continue
                if cls_f and not any(c["code"] == cls_f for c in t["classes"]):
                    continue
                res.append(enrich_train(t))
            self._send_json(200, {"ok": True, "trains": res})
            return

        if path.startswith("/api/trains/"):
            tnum = int(path.split("/")[-1])
            tr = next((t for t in STATE["trains"] if t["trainNumber"] == tnum), None)
            if not tr:
                self._send_json(404, {"ok": False, "error": "Train not found."})
                return
            self._send_json(200, {"ok": True, "train": enrich_train(tr)})
            return

        if path == "/api/seats":
            tnum = int(qs.get("train", [0])[0])
            cls_f = qs.get("class", [""])[0]
            seats = [s for s in STATE["seats"] if s["trainNumber"] == tnum and (not cls_f or s["classCode"] == cls_f)]
            self._send_json(200, {"ok": True, "seats": seats})
            return

        if path == "/api/bookings":
            self._send_json(200, {"ok": True, "bookings": STATE["reservations"]})
            return

        if path.startswith("/api/pnr/") or path.startswith("/api/bookings/"):
            pnr = int(path.split("/")[-1])
            r = next((b for b in STATE["reservations"] if b["pnr"] == pnr), None)
            if not r:
                self._send_json(404, {"ok": False, "error": "PNR not found in RAAHI reservation records."})
                return
            self._send_json(200, {"ok": True, "booking": r})
            return

        if path == "/api/waiting-list":
            self._send_json(200, {"ok": True, "waitingList": STATE["waiting_list"]})
            return

        if path == "/api/cancellations":
            self._send_json(200, {"ok": True, "cancellations": list(reversed(STATE["cancellations"]))})
            return

        if path == "/api/activity":
            self._send_json(200, {"ok": True, "activity": list(reversed(STATE["activity"]))})
            return

        if path.startswith("/api/source/"):
            fname = path.split("/")[-1]
            allowed = {"main.c", "models.h", "server.c", "file_manager.c", "train.c", "booking.c", "waiting_list.c", "search_sort.c", "json_handler.c"}
            if fname not in allowed:
                self._send_json(404, {"ok": False, "error": "Source file not allowed."})
                return
            with open(os.path.join(BACKEND_DIR, fname), "r", encoding="utf-8") as f:
                self._send_json(200, {"ok": True, "filename": fname, "code": f.read()})
            return

        self._send_json(404, {"ok": False, "error": "API endpoint not found."})

    def do_POST(self):
        path = urlparse(self.path).path
        body = self._read_json()
        if body is None:
            self._send_json(400, {"ok": False, "error": "Malformed JSON request body."})
            return

        if path == "/api/bookings":
            try:
                tnum = int(body.get("trainNumber", 0))
                age = int(body.get("age", 0))
                seat_num = int(body.get("seatNumber", 0))
            except (TypeError, ValueError):
                self._send_json(400, {"ok": False, "error": "Invalid numeric field in booking request."})
                return
            cls_code = str(body.get("classCode", "")).strip()
            jdate = str(body.get("journeyDate", "")).strip()
            pname = str(body.get("passengerName", "")).strip()
            gender = str(body.get("gender", "Other")).strip() or "Other"
            bpref = str(body.get("berthPref", "No Preference")).strip() or "No Preference"
            wl_cat = str(body.get("wlCategory", "GNWL")).strip() or "GNWL"

            try:
                datetime.strptime(jdate, "%Y-%m-%d")
            except ValueError:
                self._send_json(400, {"ok": False, "error": "Valid journey date (YYYY-MM-DD) is required."})
                return

            if len(pname) < 2:
                self._send_json(400, {"ok": False, "error": "Passenger name must be at least 2 characters."})
                return
            if age < 1 or age > 120:
                self._send_json(400, {"ok": False, "error": "Passenger age must be between 1 and 120."})
                return
            tr = next((t for t in STATE["trains"] if t["trainNumber"] == tnum), None)
            if not tr:
                self._send_json(400, {"ok": False, "error": f"Train {tnum} not found."})
                return
            cls_obj = next((c for c in tr["classes"] if c["code"] == cls_code), None)
            if not cls_obj:
                self._send_json(400, {"ok": False, "error": f"Class {cls_code} not available on train {tnum}."})
                return
            dup = next((r for r in STATE["reservations"] if r["status"] != "CAN" and r["trainNumber"] == tnum and r["classCode"] == cls_code and r["journeyDate"] == jdate and r["passengerName"].lower() == pname.lower()), None)
            if dup:
                self._send_json(400, {"ok": False, "error": f"Duplicate booking prevented: {pname} already has PNR {dup['pnr']}."})
                return

            pid = max([p["passengerId"] for p in STATE["passengers"]] + [1000]) + 1
            pnr = max([r["pnr"] for r in STATE["reservations"]] + [45218010]) + 1
            bid = max([r["bookingId"] for r in STATE["reservations"]] + [7000]) + 1
            ts = now_ts()
            STATE["passengers"].append({"passengerId": pid, "name": pname, "age": age, "gender": gender})

            target_seat = None
            if seat_num > 0:
                target_seat = next((s for s in STATE["seats"] if s["trainNumber"] == tnum and s["classCode"] == cls_code and s["seatNumber"] == seat_num), None)
                if target_seat and target_seat["isBooked"]:
                    self._send_json(400, {"ok": False, "error": f"Seat {target_seat['coach']}/{seat_num} is already booked."})
                    return
            if not target_seat and bpref != "No Preference":
                target_seat = next((s for s in STATE["seats"] if s["trainNumber"] == tnum and s["classCode"] == cls_code and not s["isBooked"] and s["berthType"] == bpref), None)
            if not target_seat:
                target_seat = next((s for s in STATE["seats"] if s["trainNumber"] == tnum and s["classCode"] == cls_code and not s["isBooked"]), None)

            if target_seat:
                target_seat["isBooked"] = True
                target_seat["pnr"] = pnr
                target_seat["passengerName"] = pname
                res = {
                    "pnr": pnr, "bookingId": bid, "trainNumber": tnum, "trainName": tr["trainName"],
                    "sourceCode": tr["sourceCode"], "destCode": tr["destCode"], "journeyDate": jdate,
                    "classCode": cls_code, "passengerId": pid, "passengerName": pname,
                    "passengerAge": age, "passengerGender": gender, "berthPref": bpref,
                    "coach": target_seat["coach"], "seatNumber": target_seat["seatNumber"],
                    "berthAllocated": target_seat["berthType"], "status": "CNF",
                    "wlCategory": "NONE", "initialWlPos": 0, "currentWlPos": 0,
                    "fare": cls_obj["baseFare"], "bookedAt": ts, "updatedAt": ts
                }
                STATE["activity"].append({"id": len(STATE["activity"]) + 1, "timestamp": ts, "eventType": "BOOKING", "trainNumber": tnum, "pnr": pnr, "status": "CNF", "description": f"Confirmed booking PNR {pnr} for {pname} ({target_seat['coach']}/{target_seat['seatNumber']})"})
            else:
                wl_pos = sum(1 for w in STATE["waiting_list"] if w["trainNumber"] == tnum and w["classCode"] == cls_code) + 1
                STATE["waiting_list"].append({
                    "pnr": pnr, "trainNumber": tnum, "classCode": cls_code, "journeyDate": jdate,
                    "passengerId": pid, "passengerName": pname, "wlCategory": wl_cat,
                    "initialPosition": wl_pos, "currentPosition": wl_pos, "enqueuedAt": ts
                })
                res = {
                    "pnr": pnr, "bookingId": bid, "trainNumber": tnum, "trainName": tr["trainName"],
                    "sourceCode": tr["sourceCode"], "destCode": tr["destCode"], "journeyDate": jdate,
                    "classCode": cls_code, "passengerId": pid, "passengerName": pname,
                    "passengerAge": age, "passengerGender": gender, "berthPref": bpref,
                    "coach": "WL", "seatNumber": 0, "berthAllocated": f"{wl_cat} {wl_pos}",
                    "status": "WL", "wlCategory": wl_cat, "initialWlPos": wl_pos, "currentWlPos": wl_pos,
                    "fare": cls_obj["baseFare"], "bookedAt": ts, "updatedAt": ts
                }
                STATE["activity"].append({"id": len(STATE["activity"]) + 1, "timestamp": ts, "eventType": "BOOKING", "trainNumber": tnum, "pnr": pnr, "status": "WL", "description": f"PNR {pnr} ({pname}) added to {wl_cat} #{wl_pos} on Train {tnum}"})

            STATE["reservations"].append(res)
            save_state(STATE)
            self._send_json(201, {"ok": True, "booking": res})
            return

        if path == "/api/bookings/cancel":
            pnr = int(body.get("pnr", 0))
            res = next((r for r in STATE["reservations"] if r["pnr"] == pnr), None)
            if not res:
                self._send_json(404, {"ok": False, "error": f"PNR {pnr} not found."})
                return
            if res["status"] == "CAN":
                self._send_json(400, {"ok": False, "error": f"PNR {pnr} is already cancelled."})
                return

            ts = now_ts()
            was_cnf = res["status"] == "CNF"
            freed_coach = res["coach"]
            freed_seat = res["seatNumber"]
            freed_berth = res["berthAllocated"]
            res["status"] = "CAN"
            res["updatedAt"] = ts

            promoted_pnr = 0
            promoted_name = ""

            if was_cnf and freed_seat > 0:
                seat_obj = next((s for s in STATE["seats"] if s["trainNumber"] == res["trainNumber"] and s["classCode"] == res["classCode"] and s["seatNumber"] == freed_seat), None)
                if seat_obj:
                    seat_obj["isBooked"] = False
                    seat_obj["pnr"] = 0
                    seat_obj["passengerName"] = ""

                wl_idx = next((i for i, w in enumerate(STATE["waiting_list"]) if w["trainNumber"] == res["trainNumber"] and w["classCode"] == res["classCode"]), -1)
                if wl_idx != -1:
                    promoted = STATE["waiting_list"].pop(wl_idx)
                    promoted_pnr = promoted["pnr"]
                    promoted_name = promoted["passengerName"]
                    if seat_obj:
                        seat_obj["isBooked"] = True
                        seat_obj["pnr"] = promoted_pnr
                        seat_obj["passengerName"] = promoted_name
                    pr = next((r for r in STATE["reservations"] if r["pnr"] == promoted_pnr), None)
                    if pr:
                        pr["status"] = "CNF"
                        pr["coach"] = freed_coach
                        pr["seatNumber"] = freed_seat
                        pr["berthAllocated"] = freed_berth
                        pr["currentWlPos"] = 0
                        pr["updatedAt"] = ts
                    pos = 1
                    for w in STATE["waiting_list"]:
                        if w["trainNumber"] == res["trainNumber"] and w["classCode"] == res["classCode"]:
                            w["currentPosition"] = pos
                            wr = next((r for r in STATE["reservations"] if r["pnr"] == w["pnr"]), None)
                            if wr:
                                wr["currentWlPos"] = pos
                                wr["berthAllocated"] = f"{w['wlCategory']} {pos}"
                            pos += 1
                    STATE["activity"].append({"id": len(STATE["activity"]) + 1, "timestamp": ts, "eventType": "PROMOTION", "trainNumber": res["trainNumber"], "pnr": promoted_pnr, "status": "CNF", "description": f"FIFO Promotion: PNR {promoted_pnr} ({promoted_name}) promoted to CNF {freed_coach}/{freed_seat}"})
            else:
                STATE["waiting_list"] = [w for w in STATE["waiting_list"] if w["pnr"] != pnr]

            can = {
                "cancellationId": len(STATE["cancellations"]) + 1, "pnr": pnr,
                "trainNumber": res["trainNumber"], "trainName": res["trainName"],
                "passengerName": res["passengerName"], "classCode": res["classCode"],
                "coach": freed_coach, "seatNumber": freed_seat,
                "promotedPnr": promoted_pnr, "promotedName": promoted_name, "cancelledAt": ts
            }
            STATE["cancellations"].append(can)
            STATE["activity"].append({"id": len(STATE["activity"]) + 1, "timestamp": ts, "eventType": "CANCELLATION", "trainNumber": res["trainNumber"], "pnr": pnr, "status": "CAN", "description": f"PNR {pnr} cancelled" + (f"; seat reassigned to PNR {promoted_pnr}" if promoted_pnr else "")})
            save_state(STATE)
            self._send_json(200, {"ok": True, "cancellation": can})
            return

        if path == "/api/admin/trains":
            tnum = int(body.get("trainNumber", 0))
            if tnum < 10000 or tnum > 99999:
                self._send_json(400, {"ok": False, "error": "Train number must be 5 digits."})
                return
            if any(t["trainNumber"] == tnum for t in STATE["trains"]):
                self._send_json(400, {"ok": False, "error": f"Train {tnum} already exists."})
                return
            src = body.get("sourceCode", "NDLS")
            dst = body.get("destCode", "AGC")
            new_t = {
                "id": len(STATE["trains"]) + 1, "trainNumber": tnum,
                "trainName": body.get("trainName", "Demo Express"), "trainType": "Express",
                "sourceCode": src, "sourceName": src, "destCode": dst, "destName": dst,
                "departureTime": body.get("departureTime", "08:00"), "arrivalTime": body.get("arrivalTime", "18:00"),
                "duration": "10h 00m", "distanceKm": 550, "runningDays": "Daily",
                "sourceUrl": "Admin Demonstration Entry", "lastVerified": now_ts(), "isDemoData": True,
                "stops": [
                    {"stationCode": src, "stationName": src, "arrivalTime": "--", "departureTime": body.get("departureTime", "08:00"), "haltMinutes": 0, "distanceKm": 0, "dayNumber": 1},
                    {"stationCode": dst, "stationName": dst, "arrivalTime": body.get("arrivalTime", "18:00"), "departureTime": "--", "haltMinutes": 0, "distanceKm": 550, "dayNumber": 1},
                ],
                "classes": [{"code": "3A", "label": "AC 3 Tier", "totalSeats": 12, "baseFare": 1450}]
            }
            STATE["trains"].append(new_t)
            for snum in range(1, 13):
                STATE["seats"].append({"trainNumber": tnum, "classCode": "3A", "coach": "B1", "seatNumber": snum, "berthType": "LB" if snum % 2 else "UB", "isBooked": False, "pnr": 0, "passengerName": ""})
            save_state(STATE)
            self._send_json(201, {"ok": True, "message": "Train added."})
            return

        if path == "/api/demo/seed":
            STATE.clear()
            STATE.update(build_seed_state(with_demo_bookings=True))
            save_state(STATE)
            self._send_json(200, {"ok": True, "message": "Demo simulation data loaded (4 CNF + 2 WL on 12951 1A)."})
            return

        if path == "/api/admin/reset":
            STATE.clear()
            STATE.update(build_seed_state(with_demo_bookings=False))
            save_state(STATE)
            self._send_json(200, {"ok": True, "message": "All bookings cleared to clean state."})
            return

        self._send_json(404, {"ok": False, "error": "API endpoint not found."})

    def do_DELETE(self):
        path = urlparse(self.path).path
        if path.startswith("/api/admin/trains/"):
            tnum = int(path.split("/")[-1])
            STATE["trains"] = [t for t in STATE["trains"] if t["trainNumber"] != tnum]
            save_state(STATE)
            self._send_json(200, {"ok": True, "message": "Train removed."})
            return
        self._send_json(404, {"ok": False, "error": "Not found."})


if __name__ == "__main__":
    print("RAAHI Local Bridge running on http://localhost:8080")
    HTTPServer(("127.0.0.1", 8080), RaahiHandler).serve_forever()
