# RAAHI — Test Cases Matrix

| ID | Description | Input | Expected Output |
| :--- | :--- | :--- | :--- |
| TC-01 | Valid train search (Binary Search) | `trainNumber = 12951` | Found `Mumbai Tejas Rajdhani` |
| TC-02 | Invalid train search | `trainNumber = 99999` | Returns `-1` (not found) |
| TC-03 | Booking with available seats | Train `12951`, Class `1A`, 1 pax | `CNF` status + allocated seat + PNR |
| TC-04 | Booking on full coach | Train `22436`, Class `CC` (0 free) | Enqueued into FIFO WL (`GNWL`) |
| TC-05 | FIFO Waiting-List enqueue | Queue length for `22436 CC` | Queue count incremented |
| TC-06 | Cancellation of confirmed ticket | Cancel seeded `22436 CC` booking | Status `CANCELLED` & seats freed |
| TC-07 | Automatic FIFO WL promotion | After cancelling 2 CNF seats | First 2 eligible WL pax promoted to `CNF` |
| TC-08 | Invalid PNR lookup | `PNR = 1234567890` | Returns `-1` / HTTP 404 |
| TC-09 | Duplicate occupied seat prevention | Request seat `H1-1` (occupied) | Rejected with occupied error |
| TC-10 | Invalid passenger age rejection | `age = 150` | Rejected by C backend validation |
| TC-11 | Bubble & Selection Sort ordering | Sort trains by `trainNumber` | Identical ascending order |
| TC-12 | Admin train insertion & deletion | Add & remove train `19999` | Added & soft-removed cleanly |
| TC-13 | Data persistence after restart | Stop & restart `raahi_server.exe` | Reloaded from `data/*.dat` |
| TC-14 | Light/Dark theme persistence | Toggle theme & reload browser | Theme restored from `localStorage` |
