#include "server.h"
#include "file_manager.h"
#include "train.h"
#include "booking.h"
#include "waiting_list.h"
#include "search_sort.h"
#include "json_handler.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <ctype.h>

#ifdef _WIN32
  #define _WIN32_WINNT 0x0601
  #include <winsock2.h>
  #include <ws2tcpip.h>
  typedef SOCKET socket_t;
  #define CLOSE_SOCKET(s) closesocket(s)
  #define INVALID_SOCK INVALID_SOCKET
#else
  #include <unistd.h>
  #include <sys/socket.h>
  #include <netinet/in.h>
  #include <arpa/inet.h>
  typedef int socket_t;
  #define CLOSE_SOCKET(s) close(s)
  #define INVALID_SOCK (-1)
#endif

static char g_frontend_dir[256] = "../frontend";

static void send_all(socket_t sock, const char* buf, size_t len) {
    size_t sent = 0;
    while (sent < len) {
        int n = send(sock, buf + sent, (int)(len - sent), 0);
        if (n <= 0) break;
        sent += (size_t)n;
    }
}

static void send_http_response(socket_t sock, int status, const char* statusText,
                               const char* contentType, const char* body, size_t bodyLen) {
    char header[1024];
    int hlen = snprintf(header, sizeof(header),
        "HTTP/1.1 %d %s\r\n"
        "Content-Type: %s\r\n"
        "Content-Length: %zu\r\n"
        "Access-Control-Allow-Origin: *\r\n"
        "Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS\r\n"
        "Access-Control-Allow-Headers: Content-Type, X-Admin-Role\r\n"
        "Connection: close\r\n\r\n",
        status, statusText, contentType, bodyLen);
    if (hlen > 0) send_all(sock, header, (size_t)hlen);
    if (body && bodyLen > 0) send_all(sock, body, bodyLen);
}

static void send_json(socket_t sock, int status, const char* json) {
    const char* st = (status == 200) ? "OK" : (status == 201) ? "Created" : (status == 400) ? "Bad Request" : (status == 404) ? "Not Found" : "Internal Server Error";
    send_http_response(sock, status, st, "application/json; charset=utf-8", json, strlen(json));
}

static void send_json_error(socket_t sock, int status, const char* msg) {
    JsonBuf jb;
    jbuf_init(&jb, 256);
    jbuf_append(&jb, "{\"ok\":false,\"error\":");
    jbuf_append_escaped(&jb, msg);
    jbuf_append(&jb, "}");
    send_json(sock, status, jb.data);
    jbuf_free(&jb);
}

static void url_decode(const char* src, char* dst, size_t dstCap) {
    size_t i = 0;
    while (*src && i + 1 < dstCap) {
        if (*src == '%' && isxdigit((unsigned char)src[1]) && isxdigit((unsigned char)src[2])) {
            char hex[3] = { src[1], src[2], '\0' };
            dst[i++] = (char)strtol(hex, NULL, 16);
            src += 3;
        } else if (*src == '+') {
            dst[i++] = ' ';
            src++;
        } else {
            dst[i++] = *src++;
        }
    }
    dst[i] = '\0';
}

static void get_query_param(const char* query, const char* key, char* out, size_t outCap) {
    out[0] = '\0';
    if (!query || !key) return;
    size_t klen = strlen(key);
    const char* p = query;
    while (*p) {
        const char* amp = strchr(p, '&');
        size_t partLen = amp ? (size_t)(amp - p) : strlen(p);
        if (partLen > klen + 1 && strncmp(p, key, klen) == 0 && p[klen] == '=') {
            char raw[256];
            size_t vlen = partLen - (klen + 1);
            if (vlen >= sizeof(raw)) vlen = sizeof(raw) - 1;
            memcpy(raw, p + klen + 1, vlen);
            raw[vlen] = '\0';
            url_decode(raw, out, outCap);
            return;
        }
        if (!amp) break;
        p = amp + 1;
    }
}

static const char* get_mime_type(const char* path) {
    const char* ext = strrchr(path, '.');
    if (!ext) return "application/octet-stream";
    if (strcmp(ext, ".html") == 0) return "text/html; charset=utf-8";
    if (strcmp(ext, ".css") == 0) return "text/css; charset=utf-8";
    if (strcmp(ext, ".js") == 0) return "application/javascript; charset=utf-8";
    if (strcmp(ext, ".svg") == 0) return "image/svg+xml";
    if (strcmp(ext, ".json") == 0) return "application/json; charset=utf-8";
    if (strcmp(ext, ".png") == 0) return "image/png";
    if (strcmp(ext, ".ico") == 0) return "image/x-icon";
    return "text/plain; charset=utf-8";
}

static void serve_static_file(socket_t sock, const char* urlPath) {
    if (strstr(urlPath, "..") != NULL) {
        send_http_response(sock, 403, "Forbidden", "text/plain", "Forbidden", 9);
        return;
    }
    char rel[256];
    if (strcmp(urlPath, "/") == 0 || urlPath[0] == '\0') {
        snprintf(rel, sizeof(rel), "index.html");
    } else {
        snprintf(rel, sizeof(rel), "%s", urlPath[0] == '/' ? urlPath + 1 : urlPath);
    }

    char fullPath[512];
    snprintf(fullPath, sizeof(fullPath), "%s/%s", g_frontend_dir, rel);
    FILE* fp = fopen(fullPath, "rb");
    if (!fp) {
        /* Fallback to index.html for SPA routes */
        snprintf(fullPath, sizeof(fullPath), "%s/index.html", g_frontend_dir);
        fp = fopen(fullPath, "rb");
        if (!fp) {
            send_http_response(sock, 404, "Not Found", "text/plain", "Not Found", 9);
            return;
        }
        rel[0] = '\0';
        snprintf(rel, sizeof(rel), "index.html");
    }

    fseek(fp, 0, SEEK_END);
    long fsize = ftell(fp);
    fseek(fp, 0, SEEK_SET);
    if (fsize < 0 || fsize > 8 * 1024 * 1024) {
        fclose(fp);
        send_http_response(sock, 500, "Internal Server Error", "text/plain", "File error", 10);
        return;
    }
    char* buf = (char*)malloc((size_t)fsize + 1);
    if (!buf) {
        fclose(fp);
        send_http_response(sock, 500, "Internal Server Error", "text/plain", "OOM", 3);
        return;
    }
    size_t nread = fread(buf, 1, (size_t)fsize, fp);
    fclose(fp);
    send_http_response(sock, 200, "OK", get_mime_type(rel), buf, nread);
    free(buf);
}

static void handle_stats(socket_t sock) {
    int activeTrains = 0;
    for (int i = 0; i < g_train_count; i++) if (g_trains[i].active) activeTrains++;
    int availSeats = train_total_available_seats_all();
    int cnfCount = 0, wlCount = 0, canCount = 0;
    for (int i = 0; i < g_reservation_count; i++) {
        if (!g_reservations[i].active) continue;
        if (strcmp(g_reservations[i].status, "CNF") == 0) cnfCount++;
        else if (strcmp(g_reservations[i].status, "WL") == 0) wlCount++;
        else if (strcmp(g_reservations[i].status, "CAN") == 0) canCount++;
    }
    JsonBuf jb;
    jbuf_init(&jb, 512);
    jbuf_appendf(&jb,
        "{\"ok\":true,\"totalTrains\":%d,\"availableSeats\":%d,\"confirmedBookings\":%d,"
        "\"waitingListCount\":%d,\"cancelledTickets\":%d,\"totalPassengers\":%d,\"totalStations\":%d}",
        activeTrains, availSeats, cnfCount, wlCount, canCount, g_passenger_count, g_station_count);
    send_json(sock, 200, jb.data);
    jbuf_free(&jb);
}

static void handle_admin_internal(socket_t sock) {
    JsonBuf jb;
    jbuf_init(&jb, 16384);
    long totalRev = 0;

    jbuf_append(&jb, "{\"ok\":true,\"occupancy\":[");
    int firstOcc = 1;
    for (int i = 0; i < g_train_count; i++) {
        Train* t = &g_trains[i];
        if (!t->active) continue;
        for (int c = 0; c < MAX_CLASSES; c++) {
            if (!t->classes[c].enabled) continue;
            int total = t->classes[c].totalSeats;
            int avail = train_count_available_seats(t->trainNumber, t->classes[c].code);
            int booked = total - avail;
            if (booked < 0) booked = 0;
            int pct = total > 0 ? (booked * 100) / total : 0;
            long rev = (long)booked * (long)t->classes[c].baseFare;
            totalRev += rev;
            if (!firstOcc) jbuf_append(&jb, ",");
            firstOcc = 0;
            jbuf_append(&jb, "{");
            jbuf_appendf(&jb, "\"trainNumber\":%d,", t->trainNumber);
            jbuf_append(&jb, "\"trainName\":"); jbuf_append_escaped(&jb, t->trainName); jbuf_append(&jb, ",");
            jbuf_append(&jb, "\"classCode\":"); jbuf_append_escaped(&jb, t->classes[c].code); jbuf_append(&jb, ",");
            jbuf_appendf(&jb, "\"booked\":%d,\"total\":%d,\"pct\":%d,\"revenue\":%ld", booked, total, pct, rev);
            jbuf_append(&jb, "}");
        }
    }
    jbuf_appendf(&jb, "],\"simulatedRevenue\":%ld,", totalRev);

    jbuf_append(&jb, "\"passengers\":[");
    for (int i = 0; i < g_passenger_count; i++) {
        if (i > 0) jbuf_append(&jb, ",");
        jbuf_append(&jb, "{");
        jbuf_appendf(&jb, "\"passengerId\":%d,", g_passengers[i].passengerId);
        jbuf_append(&jb, "\"name\":"); jbuf_append_escaped(&jb, g_passengers[i].name); jbuf_append(&jb, ",");
        jbuf_appendf(&jb, "\"age\":%d,", g_passengers[i].age);
        jbuf_append(&jb, "\"gender\":"); jbuf_append_escaped(&jb, g_passengers[i].gender);
        jbuf_append(&jb, "}");
    }
    jbuf_append(&jb, "],\"cancellations\":[");
    for (int i = g_cancellation_count - 1; i >= 0; i--) {
        if (i < g_cancellation_count - 1) jbuf_append(&jb, ",");
        Cancellation* cn = &g_cancellations[i];
        jbuf_append(&jb, "{");
        jbuf_appendf(&jb, "\"cancellationId\":%d,\"pnr\":%d,\"trainNumber\":%d,", cn->cancellationId, cn->pnr, cn->trainNumber);
        jbuf_append(&jb, "\"passengerName\":"); jbuf_append_escaped(&jb, cn->passengerName); jbuf_append(&jb, ",");
        jbuf_appendf(&jb, "\"promotedPnr\":%d,", cn->promotedPnr);
        jbuf_append(&jb, "\"promotedName\":"); jbuf_append_escaped(&jb, cn->promotedName); jbuf_append(&jb, ",");
        jbuf_append(&jb, "\"cancelledAt\":"); jbuf_append_escaped(&jb, cn->cancelledAt);
        jbuf_append(&jb, "}");
    }
    jbuf_append(&jb, "],");

    int activeTrains = 0;
    for (int i = 0; i < g_train_count; i++) if (g_trains[i].active) activeTrains++;
    jbuf_appendf(&jb,
        "\"storage\":{\"trains\":%d,\"stations\":%d,\"seats\":%d,\"passengers\":%d,"
        "\"reservations\":%d,\"waiting_list\":%d,\"cancellations\":%d,\"activity\":%d}}",
        activeTrains, g_station_count, g_seat_count, g_passenger_count,
        g_reservation_count, g_waiting_count, g_cancellation_count, g_activity_count);

    send_json(sock, 200, jb.data);
    jbuf_free(&jb);
}

static void handle_stations(socket_t sock) {
    JsonBuf jb;
    jbuf_init(&jb, 4096);
    jbuf_append(&jb, "{\"ok\":true,\"stations\":[");
    int first = 1;
    for (int i = 0; i < g_station_count; i++) {
        if (!g_stations[i].active) continue;
        if (!first) jbuf_append(&jb, ",");
        first = 0;
        jbuf_append(&jb, "{");
        jbuf_appendf(&jb, "\"id\":%d,", g_stations[i].id);
        jbuf_append(&jb, "\"code\":"); jbuf_append_escaped(&jb, g_stations[i].code); jbuf_append(&jb, ",");
        jbuf_append(&jb, "\"name\":"); jbuf_append_escaped(&jb, g_stations[i].name); jbuf_append(&jb, ",");
        jbuf_append(&jb, "\"state\":"); jbuf_append_escaped(&jb, g_stations[i].state); jbuf_append(&jb, ",");
        jbuf_appendf(&jb, "\"mapX\":%.1f,\"mapY\":%.1f", g_stations[i].mapX, g_stations[i].mapY);
        jbuf_append(&jb, "}");
    }
    jbuf_append(&jb, "]}");
    send_json(sock, 200, jb.data);
    jbuf_free(&jb);
}

static void handle_trains_list(socket_t sock, const char* query) {
    char sortBy[32], algo[32], order[16];
    get_query_param(query, "sort", sortBy, sizeof(sortBy));
    get_query_param(query, "algo", algo, sizeof(algo));
    get_query_param(query, "order", order, sizeof(order));
    int asc = (strcmp(order, "desc") != 0);

    Train temp[MAX_TRAINS];
    int count = 0;
    for (int i = 0; i < g_train_count; i++) {
        if (g_trains[i].active) temp[count++] = g_trains[i];
    }

    if (sortBy[0]) {
        if (strcmp(algo, "selection") == 0) {
            ss_selection_sort_trains(temp, count, sortBy, asc);
        } else {
            ss_bubble_sort_trains(temp, count, sortBy, asc);
        }
    }

    JsonBuf jb;
    jbuf_init(&jb, 16384);
    jbuf_append(&jb, "{\"ok\":true,\"trains\":[");
    for (int i = 0; i < count; i++) {
        if (i > 0) jbuf_append(&jb, ",");
        train_to_json(&temp[i], &jb);
    }
    jbuf_append(&jb, "]}");
    send_json(sock, 200, jb.data);
    jbuf_free(&jb);
}

static void handle_trains_search(socket_t sock, const char* query) {
    char from[64], to[64], q[64], cls[16], algo[16];
    get_query_param(query, "from", from, sizeof(from));
    get_query_param(query, "to", to, sizeof(to));
    get_query_param(query, "q", q, sizeof(q));
    get_query_param(query, "class", cls, sizeof(cls));
    get_query_param(query, "algo", algo, sizeof(algo));

    JsonBuf jb;
    jbuf_init(&jb, 16384);
    jbuf_append(&jb, "{\"ok\":true,\"trains\":[");
    int first = 1;

    /* If binary search requested for exact numeric query */
    int qNum = atoi(q);
    if (q[0] && qNum >= 10000 && strcmp(algo, "binary") == 0) {
        Train sorted[MAX_TRAINS];
        int cnt = 0;
        for (int i = 0; i < g_train_count; i++) if (g_trains[i].active) sorted[cnt++] = g_trains[i];
        ss_selection_sort_trains(sorted, cnt, "number", 1);
        int idx = ss_binary_search_train(sorted, cnt, qNum);
        if (idx != -1) {
            train_to_json(&sorted[idx], &jb);
        }
    } else {
        for (int i = 0; i < g_train_count; i++) {
            Train* t = &g_trains[i];
            if (!t->active) continue;
            if (!train_matches_route(t, from, to)) continue;
            if (q[0]) {
                char numStr[16];
                snprintf(numStr, sizeof(numStr), "%d", t->trainNumber);
                if (!ss_str_contains_ci(numStr, q) &&
                    !ss_str_contains_ci(t->trainName, q) &&
                    !ss_str_contains_ci(t->sourceName, q) &&
                    !ss_str_contains_ci(t->destName, q)) {
                    continue;
                }
            }
            if (cls[0]) {
                int hasCls = 0;
                for (int c = 0; c < MAX_CLASSES; c++) {
                    if (t->classes[c].enabled && strcmp(t->classes[c].code, cls) == 0) {
                        hasCls = 1;
                        break;
                    }
                }
                if (!hasCls) continue;
            }
            if (!first) jbuf_append(&jb, ",");
            first = 0;
            train_to_json(t, &jb);
        }
    }
    jbuf_append(&jb, "]}");
    send_json(sock, 200, jb.data);
    jbuf_free(&jb);
}

static void handle_seats_get(socket_t sock, const char* query) {
    char trainStr[16], cls[16];
    get_query_param(query, "train", trainStr, sizeof(trainStr));
    get_query_param(query, "class", cls, sizeof(cls));
    int trainNum = atoi(trainStr);
    if (trainNum <= 0) {
        send_json_error(sock, 400, "Valid train number query parameter is required.");
        return;
    }

    JsonBuf jb;
    jbuf_init(&jb, 8192);
    jbuf_append(&jb, "{\"ok\":true,\"seats\":[");
    int first = 1;
    for (int i = 0; i < g_seat_count; i++) {
        if (g_seats[i].trainNumber == trainNum &&
            (!cls[0] || strcmp(g_seats[i].classCode, cls) == 0)) {
            if (!first) jbuf_append(&jb, ",");
            first = 0;
            jbuf_append(&jb, "{");
            jbuf_appendf(&jb, "\"trainNumber\":%d,", g_seats[i].trainNumber);
            jbuf_append(&jb, "\"classCode\":"); jbuf_append_escaped(&jb, g_seats[i].classCode); jbuf_append(&jb, ",");
            jbuf_append(&jb, "\"coach\":"); jbuf_append_escaped(&jb, g_seats[i].coach); jbuf_append(&jb, ",");
            jbuf_appendf(&jb, "\"seatNumber\":%d,", g_seats[i].seatNumber);
            jbuf_append(&jb, "\"berthType\":"); jbuf_append_escaped(&jb, g_seats[i].berthType); jbuf_append(&jb, ",");
            jbuf_appendf(&jb, "\"isBooked\":%s,\"pnr\":%d,", g_seats[i].isBooked ? "true" : "false", g_seats[i].pnr);
            jbuf_append(&jb, "\"passengerName\":"); jbuf_append_escaped(&jb, g_seats[i].passengerName);
            jbuf_append(&jb, "}");
        }
    }
    jbuf_append(&jb, "]}");
    send_json(sock, 200, jb.data);
    jbuf_free(&jb);
}

static void handle_bookings_list(socket_t sock) {
    /* Demonstrate dynamic Linked List construction & traversal in C */
    ReservationLLNode* head = booking_build_linked_list();
    JsonBuf jb;
    jbuf_init(&jb, 16384);
    jbuf_append(&jb, "{\"ok\":true,\"bookings\":[");
    ReservationLLNode* curr = head;
    int first = 1;
    while (curr) {
        if (!first) jbuf_append(&jb, ",");
        first = 0;
        booking_to_json(&curr->data, &jb);
        curr = curr->next;
    }
    jbuf_append(&jb, "]}");
    booking_free_linked_list(head);
    send_json(sock, 200, jb.data);
    jbuf_free(&jb);
}

static void handle_waiting_list(socket_t sock, const char* query) {
    char trainStr[16], cls[16];
    get_query_param(query, "train", trainStr, sizeof(trainStr));
    get_query_param(query, "class", cls, sizeof(cls));
    int filterTrain = atoi(trainStr);

    JsonBuf jb;
    jbuf_init(&jb, 8192);
    jbuf_append(&jb, "{\"ok\":true,\"waitingList\":[");
    int first = 1;
    for (int i = 0; i < g_waiting_count; i++) {
        WaitingNode* w = &g_waiting_list[i];
        if (!w->active) continue;
        if (filterTrain > 0 && w->trainNumber != filterTrain) continue;
        if (cls[0] && strcmp(w->classCode, cls) != 0) continue;
        if (!first) jbuf_append(&jb, ",");
        first = 0;
        jbuf_append(&jb, "{");
        jbuf_appendf(&jb, "\"pnr\":%d,\"trainNumber\":%d,", w->pnr, w->trainNumber);
        jbuf_append(&jb, "\"classCode\":"); jbuf_append_escaped(&jb, w->classCode); jbuf_append(&jb, ",");
        jbuf_append(&jb, "\"journeyDate\":"); jbuf_append_escaped(&jb, w->journeyDate); jbuf_append(&jb, ",");
        jbuf_append(&jb, "\"passengerName\":"); jbuf_append_escaped(&jb, w->passengerName); jbuf_append(&jb, ",");
        jbuf_append(&jb, "\"wlCategory\":"); jbuf_append_escaped(&jb, w->wlCategory); jbuf_append(&jb, ",");
        jbuf_appendf(&jb, "\"initialPosition\":%d,\"currentPosition\":%d,", w->initialPosition, w->currentPosition);
        jbuf_append(&jb, "\"enqueuedAt\":"); jbuf_append_escaped(&jb, w->enqueuedAt);
        jbuf_append(&jb, "}");
    }
    jbuf_append(&jb, "]}");
    send_json(sock, 200, jb.data);
    jbuf_free(&jb);
}

static void handle_cancellations(socket_t sock) {
    JsonBuf jb;
    jbuf_init(&jb, 8192);
    jbuf_append(&jb, "{\"ok\":true,\"cancellations\":[");
    for (int i = g_cancellation_count - 1; i >= 0; i--) {
        if (i < g_cancellation_count - 1) jbuf_append(&jb, ",");
        Cancellation* c = &g_cancellations[i];
        jbuf_append(&jb, "{");
        jbuf_appendf(&jb, "\"cancellationId\":%d,\"pnr\":%d,\"trainNumber\":%d,", c->cancellationId, c->pnr, c->trainNumber);
        jbuf_append(&jb, "\"trainName\":"); jbuf_append_escaped(&jb, c->trainName); jbuf_append(&jb, ",");
        jbuf_append(&jb, "\"passengerName\":"); jbuf_append_escaped(&jb, c->passengerName); jbuf_append(&jb, ",");
        jbuf_append(&jb, "\"classCode\":"); jbuf_append_escaped(&jb, c->classCode); jbuf_append(&jb, ",");
        jbuf_append(&jb, "\"coach\":"); jbuf_append_escaped(&jb, c->coach); jbuf_append(&jb, ",");
        jbuf_appendf(&jb, "\"seatNumber\":%d,\"promotedPnr\":%d,", c->seatNumber, c->promotedPnr);
        jbuf_append(&jb, "\"promotedName\":"); jbuf_append_escaped(&jb, c->promotedName); jbuf_append(&jb, ",");
        jbuf_append(&jb, "\"cancelledAt\":"); jbuf_append_escaped(&jb, c->cancelledAt);
        jbuf_append(&jb, "}");
    }
    jbuf_append(&jb, "]}");
    send_json(sock, 200, jb.data);
    jbuf_free(&jb);
}

static void handle_activity(socket_t sock) {
    JsonBuf jb;
    jbuf_init(&jb, 8192);
    jbuf_append(&jb, "{\"ok\":true,\"activity\":[");
    for (int i = g_activity_count - 1; i >= 0; i--) {
        if (i < g_activity_count - 1) jbuf_append(&jb, ",");
        ActivityEvent* a = &g_activity[i];
        jbuf_append(&jb, "{");
        jbuf_appendf(&jb, "\"id\":%d,", a->id);
        jbuf_append(&jb, "\"timestamp\":"); jbuf_append_escaped(&jb, a->timestamp); jbuf_append(&jb, ",");
        jbuf_append(&jb, "\"eventType\":"); jbuf_append_escaped(&jb, a->eventType); jbuf_append(&jb, ",");
        jbuf_appendf(&jb, "\"trainNumber\":%d,\"pnr\":%d,", a->trainNumber, a->pnr);
        jbuf_append(&jb, "\"status\":"); jbuf_append_escaped(&jb, a->status); jbuf_append(&jb, ",");
        jbuf_append(&jb, "\"description\":"); jbuf_append_escaped(&jb, a->description);
        jbuf_append(&jb, "}");
    }
    jbuf_append(&jb, "]}");
    send_json(sock, 200, jb.data);
    jbuf_free(&jb);
}

static void handle_source_code(socket_t sock, const char* filename) {
    const char* allowed[] = {
        "main.c", "models.h", "server.c", "file_manager.c", "train.c",
        "booking.c", "waiting_list.c", "search_sort.c", "json_handler.c"
    };
    int valid = 0;
    for (int i = 0; i < 9; i++) {
        if (strcmp(filename, allowed[i]) == 0) { valid = 1; break; }
    }
    if (!valid) {
        send_json_error(sock, 404, "Source file not in allowed backend module list.");
        return;
    }

    char path[256];
    snprintf(path, sizeof(path), "%s", filename);
    FILE* fp = fopen(path, "rb");
    if (!fp) {
        snprintf(path, sizeof(path), "backend/%s", filename);
        fp = fopen(path, "rb");
    }
    if (!fp) {
        send_json_error(sock, 404, "Could not open backend source file.");
        return;
    }
    fseek(fp, 0, SEEK_END);
    long sz = ftell(fp);
    fseek(fp, 0, SEEK_SET);
    char* src = (char*)malloc((size_t)sz + 1);
    if (!src) { fclose(fp); send_json_error(sock, 500, "Out of memory."); return; }
    size_t nr = fread(src, 1, (size_t)sz, fp);
    src[nr] = '\0';
    fclose(fp);

    JsonBuf jb;
    jbuf_init(&jb, nr + 256);
    jbuf_append(&jb, "{\"ok\":true,\"filename\":");
    jbuf_append_escaped(&jb, filename);
    jbuf_append(&jb, ",\"code\":");
    jbuf_append_escaped(&jb, src);
    jbuf_append(&jb, "}");
    send_json(sock, 200, jb.data);
    jbuf_free(&jb);
    free(src);
}

static void handle_request(socket_t sock, const char* reqBuf, int reqLen) {
    char method[16] = "", rawPath[512] = "";
    if (sscanf(reqBuf, "%15s %511s", method, rawPath) != 2) {
        send_json_error(sock, 400, "Malformed HTTP request.");
        return;
    }

    if (strcmp(method, "OPTIONS") == 0) {
        send_http_response(sock, 204, "No Content", "text/plain", "", 0);
        return;
    }

    char path[512] = "", query[512] = "";
    const char* qmark = strchr(rawPath, '?');
    if (qmark) {
        size_t plen = (size_t)(qmark - rawPath);
        if (plen >= sizeof(path)) plen = sizeof(path) - 1;
        memcpy(path, rawPath, plen);
        path[plen] = '\0';
        snprintf(query, sizeof(query), "%s", qmark + 1);
    } else {
        snprintf(path, sizeof(path), "%s", rawPath);
    }

    const char* body = strstr(reqBuf, "\r\n\r\n");
    body = body ? (body + 4) : "";
    (void)reqLen;

    /* API routing */
    if (strncmp(path, "/api/", 5) != 0) {
        serve_static_file(sock, path);
        return;
    }

    if (strcmp(method, "GET") == 0 && strcmp(path, "/api/health") == 0) {
        send_json(sock, 200, "{\"ok\":true,\"service\":\"RAAHI C Backend\",\"version\":\"1.0.0\"}");
        return;
    }
    if (strcmp(method, "GET") == 0 && (strcmp(path, "/api/stats") == 0 || strcmp(path, "/api/admin/dashboard") == 0)) {
        handle_stats(sock);
        return;
    }
    if (strcmp(method, "GET") == 0 && strcmp(path, "/api/admin/internal") == 0) {
        handle_admin_internal(sock);
        return;
    }
    if (strcmp(method, "GET") == 0 && strcmp(path, "/api/stations") == 0) {
        handle_stations(sock);
        return;
    }
    if (strcmp(method, "GET") == 0 && strcmp(path, "/api/trains") == 0) {
        handle_trains_list(sock, query);
        return;
    }
    if (strcmp(method, "GET") == 0 && strcmp(path, "/api/trains/search") == 0) {
        handle_trains_search(sock, query);
        return;
    }
    if (strcmp(method, "GET") == 0 && strncmp(path, "/api/trains/", 12) == 0) {
        int num = atoi(path + 12);
        int idx = ss_linear_search_train(g_trains, g_train_count, num);
        if (idx == -1) {
            send_json_error(sock, 404, "Train not found.");
            return;
        }
        JsonBuf jb;
        jbuf_init(&jb, 4096);
        jbuf_append(&jb, "{\"ok\":true,\"train\":");
        train_to_json(&g_trains[idx], &jb);
        jbuf_append(&jb, "}");
        send_json(sock, 200, jb.data);
        jbuf_free(&jb);
        return;
    }
    if (strcmp(method, "GET") == 0 && strcmp(path, "/api/seats") == 0) {
        handle_seats_get(sock, query);
        return;
    }
    if (strcmp(method, "GET") == 0 && strcmp(path, "/api/bookings") == 0) {
        handle_bookings_list(sock);
        return;
    }
    if (strcmp(method, "GET") == 0 && (strncmp(path, "/api/bookings/", 14) == 0 || strncmp(path, "/api/pnr/", 9) == 0)) {
        int pnr = atoi(strncmp(path, "/api/pnr/", 9) == 0 ? (path + 9) : (path + 14));
        Reservation* r = booking_find_by_pnr(pnr);
        if (!r) {
            send_json_error(sock, 404, "PNR not found in RAAHI reservation records.");
            return;
        }
        JsonBuf jb;
        jbuf_init(&jb, 2048);
        jbuf_append(&jb, "{\"ok\":true,\"booking\":");
        booking_to_json(r, &jb);
        jbuf_append(&jb, "}");
        send_json(sock, 200, jb.data);
        jbuf_free(&jb);
        return;
    }
    if (strcmp(method, "POST") == 0 && strcmp(path, "/api/bookings") == 0) {
        int trainNum = 0, age = 0, seatNum = 0;
        char cls[16] = "", jdate[16] = "", pname[64] = "", gender[16] = "", bpref[16] = "", contact[32] = "", wlCat[12] = "GNWL";
        json_get_int(body, "trainNumber", &trainNum);
        json_get_string(body, "classCode", cls, sizeof(cls));
        json_get_string(body, "journeyDate", jdate, sizeof(jdate));
        json_get_string(body, "passengerName", pname, sizeof(pname));
        json_get_int(body, "age", &age);
        json_get_string(body, "gender", gender, sizeof(gender));
        json_get_string(body, "berthPref", bpref, sizeof(bpref));
        json_get_string(body, "contact", contact, sizeof(contact));
        json_get_int(body, "seatNumber", &seatNum);
        json_get_string(body, "wlCategory", wlCat, sizeof(wlCat));

        Reservation res;
        char err[256] = "";
        if (!booking_create(trainNum, cls, jdate, pname, age, gender, bpref, contact, seatNum, wlCat, &res, err, sizeof(err))) {
            send_json_error(sock, 400, err);
            return;
        }
        JsonBuf jb;
        jbuf_init(&jb, 2048);
        jbuf_append(&jb, "{\"ok\":true,\"booking\":");
        booking_to_json(&res, &jb);
        jbuf_append(&jb, "}");
        send_json(sock, 201, jb.data);
        jbuf_free(&jb);
        return;
    }
    if (strcmp(method, "POST") == 0 && strcmp(path, "/api/bookings/cancel") == 0) {
        int pnr = 0;
        json_get_int(body, "pnr", &pnr);
        Cancellation can;
        char err[256] = "";
        if (!booking_cancel(pnr, &can, err, sizeof(err))) {
            send_json_error(sock, 400, err);
            return;
        }
        JsonBuf jb;
        jbuf_init(&jb, 1024);
        jbuf_append(&jb, "{\"ok\":true,\"cancellation\":{");
        jbuf_appendf(&jb, "\"cancellationId\":%d,\"pnr\":%d,\"trainNumber\":%d,", can.cancellationId, can.pnr, can.trainNumber);
        jbuf_append(&jb, "\"passengerName\":"); jbuf_append_escaped(&jb, can.passengerName); jbuf_append(&jb, ",");
        jbuf_append(&jb, "\"coach\":"); jbuf_append_escaped(&jb, can.coach); jbuf_append(&jb, ",");
        jbuf_appendf(&jb, "\"seatNumber\":%d,\"promotedPnr\":%d,", can.seatNumber, can.promotedPnr);
        jbuf_append(&jb, "\"promotedName\":"); jbuf_append_escaped(&jb, can.promotedName); jbuf_append(&jb, ",");
        jbuf_append(&jb, "\"cancelledAt\":"); jbuf_append_escaped(&jb, can.cancelledAt);
        jbuf_append(&jb, "}}");
        send_json(sock, 200, jb.data);
        jbuf_free(&jb);
        return;
    }
    if (strcmp(method, "GET") == 0 && strcmp(path, "/api/waiting-list") == 0) {
        handle_waiting_list(sock, query);
        return;
    }
    if (strcmp(method, "GET") == 0 && strcmp(path, "/api/cancellations") == 0) {
        handle_cancellations(sock);
        return;
    }
    if (strcmp(method, "GET") == 0 && strcmp(path, "/api/activity") == 0) {
        handle_activity(sock);
        return;
    }
    if (strcmp(method, "GET") == 0 && strncmp(path, "/api/source/", 12) == 0) {
        handle_source_code(sock, path + 12);
        return;
    }
    if (strcmp(method, "POST") == 0 && strcmp(path, "/api/admin/trains") == 0) {
        int tnum = 0, dist = 650, sl = 0, a3 = 12, a2 = 8, a1 = 0, cc = 0;
        char tname[80] = "", ttype[32] = "Express", src[12] = "", dst[12] = "", dep[12] = "08:00", arr[12] = "20:00", dur[20] = "12h 00m", rdays[32] = "Daily";
        json_get_int(body, "trainNumber", &tnum);
        json_get_string(body, "trainName", tname, sizeof(tname));
        json_get_string(body, "trainType", ttype, sizeof(ttype));
        json_get_string(body, "sourceCode", src, sizeof(src));
        json_get_string(body, "destCode", dst, sizeof(dst));
        json_get_string(body, "departureTime", dep, sizeof(dep));
        json_get_string(body, "arrivalTime", arr, sizeof(arr));
        json_get_string(body, "duration", dur, sizeof(dur));
        json_get_int(body, "distanceKm", &dist);
        json_get_string(body, "runningDays", rdays, sizeof(rdays));
        json_get_int(body, "slSeats", &sl);
        json_get_int(body, "a3Seats", &a3);
        json_get_int(body, "a2Seats", &a2);
        json_get_int(body, "a1Seats", &a1);
        json_get_int(body, "ccSeats", &cc);

        char err[256] = "";
        if (!train_admin_add(tnum, tname, ttype, src, dst, dep, arr, dur, dist, rdays, sl, a3, a2, a1, cc, err, sizeof(err))) {
            send_json_error(sock, 400, err);
            return;
        }
        send_json(sock, 201, "{\"ok\":true,\"message\":\"Train added successfully.\"}");
        return;
    }
    if (strcmp(method, "DELETE") == 0 && strncmp(path, "/api/admin/trains/", 18) == 0) {
        int tnum = atoi(path + 18);
        if (!train_admin_delete(tnum)) {
            send_json_error(sock, 404, "Train not found.");
            return;
        }
        send_json(sock, 200, "{\"ok\":true,\"message\":\"Train removed.\"}");
        return;
    }
    if (strcmp(method, "POST") == 0 && strcmp(path, "/api/admin/stations") == 0) {
        char code[12] = "", name[64] = "", state[40] = "";
        double mx = 450.0, my = 300.0;
        json_get_string(body, "code", code, sizeof(code));
        json_get_string(body, "name", name, sizeof(name));
        json_get_string(body, "state", state, sizeof(state));
        json_get_double(body, "mapX", &mx);
        json_get_double(body, "mapY", &my);
        char err[256] = "";
        if (!station_admin_add(code, name, state, mx, my, err, sizeof(err))) {
            send_json_error(sock, 400, err);
            return;
        }
        send_json(sock, 201, "{\"ok\":true,\"message\":\"Station added.\"}");
        return;
    }
    if (strcmp(method, "POST") == 0 && strcmp(path, "/api/demo/seed") == 0) {
        fm_seed_demo_bookings();
        send_json(sock, 200, "{\"ok\":true,\"message\":\"Demo simulation data loaded (4 CNF + 2 WL on 12951 1A).\"}");
        return;
    }
    if (strcmp(method, "POST") == 0 && strcmp(path, "/api/admin/reset") == 0) {
        fm_reset_demo_data();
        send_json(sock, 200, "{\"ok\":true,\"message\":\"All bookings cleared to clean state.\"}");
        return;
    }

    send_json_error(sock, 404, "API endpoint not found.");
}

int server_start(int port, const char* frontend_dir) {
    if (frontend_dir && frontend_dir[0]) {
        snprintf(g_frontend_dir, sizeof(g_frontend_dir), "%s", frontend_dir);
    }

#ifdef _WIN32
    WSADATA wsa;
    if (WSAStartup(MAKEWORD(2, 2), &wsa) != 0) {
        fprintf(stderr, "WSAStartup failed.\n");
        return 1;
    }
#endif

    socket_t server_fd = socket(AF_INET, SOCK_STREAM, 0);
    if (server_fd == INVALID_SOCK) {
        fprintf(stderr, "Failed to create socket.\n");
        return 1;
    }

    int opt = 1;
    setsockopt(server_fd, SOL_SOCKET, SO_REUSEADDR, (const char*)&opt, sizeof(opt));

    struct sockaddr_in addr;
    memset(&addr, 0, sizeof(addr));
    addr.sin_family = AF_INET;
    addr.sin_addr.s_addr = INADDR_ANY;
    addr.sin_port = htons((uint16_t)port);

    if (bind(server_fd, (struct sockaddr*)&addr, sizeof(addr)) < 0) {
        fprintf(stderr, "Bind failed on port %d.\n", port);
        CLOSE_SOCKET(server_fd);
        return 1;
    }

    if (listen(server_fd, 16) < 0) {
        fprintf(stderr, "Listen failed.\n");
        CLOSE_SOCKET(server_fd);
        return 1;
    }

    printf("============================================================\n");
    printf("  RAAHI C Backend Server Running\n");
    printf("  URL:      http://localhost:%d\n", port);
    printf("  Frontend: %s\n", g_frontend_dir);
    printf("  Press Ctrl+C to stop safely.\n");
    printf("============================================================\n");
    fflush(stdout);

    for (;;) {
        struct sockaddr_in client_addr;
        socklen_t client_len = sizeof(client_addr);
        socket_t client_fd = accept(server_fd, (struct sockaddr*)&client_addr, &client_len);
        if (client_fd == INVALID_SOCK) continue;

        char reqBuf[16384];
        int total = 0;
        int n = recv(client_fd, reqBuf, sizeof(reqBuf) - 1, 0);
        if (n > 0) {
            total = n;
            reqBuf[total] = '\0';
            /* If Content-Length indicates more body, read remaining */
            const char* cl = strstr(reqBuf, "Content-Length:");
            if (!cl) cl = strstr(reqBuf, "content-length:");
            const char* hdrEnd = strstr(reqBuf, "\r\n\r\n");
            if (cl && hdrEnd) {
                int contentLen = atoi(cl + 15);
                int headerSize = (int)(hdrEnd - reqBuf) + 4;
                int expected = headerSize + contentLen;
                if (expected > (int)sizeof(reqBuf) - 1) expected = (int)sizeof(reqBuf) - 1;
                while (total < expected) {
                    int more = recv(client_fd, reqBuf + total, (int)sizeof(reqBuf) - 1 - total, 0);
                    if (more <= 0) break;
                    total += more;
                }
                reqBuf[total] = '\0';
            }
            handle_request(client_fd, reqBuf, total);
        }
        CLOSE_SOCKET(client_fd);
    }

    CLOSE_SOCKET(server_fd);
#ifdef _WIN32
    WSACleanup();
#endif
    return 0;
}
