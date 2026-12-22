# RAAHI — Project Report Reference Documentation

**Title:** RAAHI: Railway Reservation and Waiting List Management System Using C Programming  
**Tagline:** Every journey has a better way.

## Core Chapters
All 23 academic chapters (Abstract, Introduction, Problem Statement, Objectives, Existing System, Limitations, Proposed System, Software/Hardware Requirements, System Architecture, Module Description, Data Structures, Algorithms, File Organisation, Implementation, Screenshots, Testing, Results, Advantages, Limitations, Future Enhancements, Conclusion, and References) are built directly into the live **Project Report** page inside the RAAHI web application for interactive reading and printing.

## Key Academic Limitations (For Viva Transparency)
1. **Simplified FIFO Waiting List:** RAAHI uses a pure FIFO linked-list queue scoped by `(trainNumber, classCode)` to clearly demonstrate queue enqueue/dequeue concepts. Real Indian Railways reservation charting involves complex RAC half-berth pairing, multi-quota transfer matrices, dynamic pricing, and regional boarding rules.
2. **Static Reference Schedules:** Train numbers, names, stations, and schedules reflect authentic Indian Railways reference corridors documented publicly. They are not live real-time NTES/IRCTC feeds.
3. **Single-Threaded Accept Loop:** `server.c` processes HTTP requests sequentially via `select()` + `accept()`, which is deterministic, easy to debug, and race-free for local classroom demonstrations.
