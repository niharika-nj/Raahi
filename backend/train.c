#include "train.h"
#include "file_manager.h"
#include "search_sort.h"
#include <stdio.h>
#include <string.h>

int train_count_available_seats(int trainNumber, const char* classCode) {
    int count = 0;
    for (int i = 0; i < g_seat_count; i++) {
        if (g_seats[i].trainNumber == trainNumber && !g_seats[i].isBooked) {
            if (!classCode || !classCode[0] || strcmp(g_seats[i].classCode, classCode) == 0) {
                count++;
            }
        }
    }
    return count;
}

int train_total_available_seats_all(void) {
    int count = 0;
    for (int i = 0; i < g_seat_count; i++) {
        if (!g_seats[i].isBooked) {
            /* Verify train is active */
            int idx = ss_linear_search_train(g_trains, g_train_count, g_seats[i].trainNumber);
            if (idx != -1) count++;
        }
    }
    return count;
}

int train_matches_route(const Train* t, const char* fromCode, const char* toCode) {
    if (!t || !t->active) return 0;
    int hasFrom = (!fromCode || !fromCode[0]);
    int hasTo = (!toCode || !toCode[0]);
    if (hasFrom && hasTo) return 1;

    int fromIdx = -1;
    int toIdx = -1;
    for (int i = 0; i < t->stopCount; i++) {
        if (!hasFrom && (ss_str_contains_ci(t->stops[i].stationCode, fromCode) ||
                         ss_str_contains_ci(t->stops[i].stationName, fromCode))) {
            if (fromIdx == -1) fromIdx = i;
        }
        if (!hasTo && (ss_str_contains_ci(t->stops[i].stationCode, toCode) ||
                       ss_str_contains_ci(t->stops[i].stationName, toCode))) {
            toIdx = i;
        }
    }
    if (!hasFrom && !hasTo) {
        return (fromIdx != -1 && toIdx != -1 && fromIdx < toIdx);
    }
    if (!hasFrom) return (fromIdx != -1);
    return (toIdx != -1);
}

void train_to_json(const Train* t, JsonBuf* jb) {
    jbuf_append(jb, "{");
    jbuf_appendf(jb, "\"id\":%d,\"trainNumber\":%d,", t->id, t->trainNumber);
    jbuf_append(jb, "\"trainName\":"); jbuf_append_escaped(jb, t->trainName); jbuf_append(jb, ",");
    jbuf_append(jb, "\"trainType\":"); jbuf_append_escaped(jb, t->trainType); jbuf_append(jb, ",");
    jbuf_append(jb, "\"sourceCode\":"); jbuf_append_escaped(jb, t->sourceCode); jbuf_append(jb, ",");
    jbuf_append(jb, "\"sourceName\":"); jbuf_append_escaped(jb, t->sourceName); jbuf_append(jb, ",");
    jbuf_append(jb, "\"destCode\":"); jbuf_append_escaped(jb, t->destCode); jbuf_append(jb, ",");
    jbuf_append(jb, "\"destName\":"); jbuf_append_escaped(jb, t->destName); jbuf_append(jb, ",");
    jbuf_append(jb, "\"departureTime\":"); jbuf_append_escaped(jb, t->departureTime); jbuf_append(jb, ",");
    jbuf_append(jb, "\"arrivalTime\":"); jbuf_append_escaped(jb, t->arrivalTime); jbuf_append(jb, ",");
    jbuf_append(jb, "\"duration\":"); jbuf_append_escaped(jb, t->duration); jbuf_append(jb, ",");
    jbuf_appendf(jb, "\"distanceKm\":%d,", t->distanceKm);
    jbuf_append(jb, "\"runningDays\":"); jbuf_append_escaped(jb, t->runningDays); jbuf_append(jb, ",");
    jbuf_append(jb, "\"sourceUrl\":"); jbuf_append_escaped(jb, t->sourceUrl); jbuf_append(jb, ",");
    jbuf_append(jb, "\"lastVerified\":"); jbuf_append_escaped(jb, t->lastVerified); jbuf_append(jb, ",");
    jbuf_appendf(jb, "\"isDemoData\":%s,", t->isDemoData ? "true" : "false");
    jbuf_appendf(jb, "\"availableSeats\":%d,", train_count_available_seats(t->trainNumber, NULL));

    /* Stops */
    jbuf_append(jb, "\"stops\":[");
    for (int i = 0; i < t->stopCount; i++) {
        if (i > 0) jbuf_append(jb, ",");
        jbuf_append(jb, "{");
        jbuf_append(jb, "\"stationCode\":"); jbuf_append_escaped(jb, t->stops[i].stationCode); jbuf_append(jb, ",");
        jbuf_append(jb, "\"stationName\":"); jbuf_append_escaped(jb, t->stops[i].stationName); jbuf_append(jb, ",");
        jbuf_append(jb, "\"arrivalTime\":"); jbuf_append_escaped(jb, t->stops[i].arrivalTime); jbuf_append(jb, ",");
        jbuf_append(jb, "\"departureTime\":"); jbuf_append_escaped(jb, t->stops[i].departureTime); jbuf_append(jb, ",");
        jbuf_appendf(jb, "\"haltMinutes\":%d,\"distanceKm\":%d,\"dayNumber\":%d",
                     t->stops[i].haltMinutes, t->stops[i].distanceKm, t->stops[i].dayNumber);
        jbuf_append(jb, "}");
    }
    jbuf_append(jb, "],");

    /* Classes */
    jbuf_append(jb, "\"classes\":[");
    int firstCls = 1;
    for (int c = 0; c < MAX_CLASSES; c++) {
        if (!t->classes[c].enabled) continue;
        if (!firstCls) jbuf_append(jb, ",");
        firstCls = 0;
        int avail = train_count_available_seats(t->trainNumber, t->classes[c].code);
        jbuf_append(jb, "{");
        jbuf_append(jb, "\"code\":"); jbuf_append_escaped(jb, t->classes[c].code); jbuf_append(jb, ",");
        jbuf_append(jb, "\"label\":"); jbuf_append_escaped(jb, t->classes[c].label); jbuf_append(jb, ",");
        jbuf_appendf(jb, "\"totalSeats\":%d,\"availableSeats\":%d,\"baseFare\":%d",
                     t->classes[c].totalSeats, avail, t->classes[c].baseFare);
        jbuf_append(jb, "}");
    }
    jbuf_append(jb, "]}");
}

static const char* find_station_name(const char* code) {
    for (int i = 0; i < g_station_count; i++) {
        if (g_stations[i].active && strcmp(g_stations[i].code, code) == 0) {
            return g_stations[i].name;
        }
    }
    return code;
}

int train_admin_add(int trainNumber, const char* trainName, const char* trainType,
                    const char* sourceCode, const char* destCode,
                    const char* depTime, const char* arrTime, const char* duration,
                    int distanceKm, const char* runningDays,
                    int slSeats, int a3Seats, int a2Seats, int a1Seats, int ccSeats,
                    char* errBuf, int errCap) {
    if (trainNumber < 10000 || trainNumber > 99999) {
        snprintf(errBuf, (size_t)errCap, "Train number must be a 5-digit integer.");
        return 0;
    }
    if (!trainName || !trainName[0] || !sourceCode || !sourceCode[0] || !destCode || !destCode[0]) {
        snprintf(errBuf, (size_t)errCap, "Train name, source code, and destination code are required.");
        return 0;
    }
    if (strcmp(sourceCode, destCode) == 0) {
        snprintf(errBuf, (size_t)errCap, "Source and destination stations cannot be identical.");
        return 0;
    }
    if (ss_linear_search_train(g_trains, g_train_count, trainNumber) != -1) {
        snprintf(errBuf, (size_t)errCap, "Train %d already exists.", trainNumber);
        return 0;
    }
    if (g_train_count >= MAX_TRAINS) {
        snprintf(errBuf, (size_t)errCap, "Maximum train capacity reached.");
        return 0;
    }

    Train* t = &g_trains[g_train_count++];
    memset(t, 0, sizeof(Train));
    t->id = g_train_count;
    t->trainNumber = trainNumber;
    snprintf(t->trainName, sizeof(t->trainName), "%s", trainName);
    snprintf(t->trainType, sizeof(t->trainType), "%s", (trainType && trainType[0]) ? trainType : "Express");
    snprintf(t->sourceCode, sizeof(t->sourceCode), "%s", sourceCode);
    snprintf(t->sourceName, sizeof(t->sourceName), "%s", find_station_name(sourceCode));
    snprintf(t->destCode, sizeof(t->destCode), "%s", destCode);
    snprintf(t->destName, sizeof(t->destName), "%s", find_station_name(destCode));
    snprintf(t->departureTime, sizeof(t->departureTime), "%s", (depTime && depTime[0]) ? depTime : "08:00");
    snprintf(t->arrivalTime, sizeof(t->arrivalTime), "%s", (arrTime && arrTime[0]) ? arrTime : "20:00");
    snprintf(t->duration, sizeof(t->duration), "%s", (duration && duration[0]) ? duration : "12h 00m");
    t->distanceKm = distanceKm > 0 ? distanceKm : 650;
    snprintf(t->runningDays, sizeof(t->runningDays), "%s", (runningDays && runningDays[0]) ? runningDays : "Daily");

    t->stopCount = 2;
    memcpy(t->stops[0].stationCode, t->sourceCode, sizeof(t->stops[0].stationCode));
    memcpy(t->stops[0].stationName, t->sourceName, sizeof(t->stops[0].stationName));
    snprintf(t->stops[0].arrivalTime, sizeof(t->stops[0].arrivalTime), "--");
    memcpy(t->stops[0].departureTime, t->departureTime, sizeof(t->stops[0].departureTime));
    t->stops[0].dayNumber = 1;

    memcpy(t->stops[1].stationCode, t->destCode, sizeof(t->stops[1].stationCode));
    memcpy(t->stops[1].stationName, t->destName, sizeof(t->stops[1].stationName));
    memcpy(t->stops[1].arrivalTime, t->arrivalTime, sizeof(t->stops[1].arrivalTime));
    snprintf(t->stops[1].departureTime, sizeof(t->stops[1].departureTime), "--");
    t->stops[1].distanceKm = t->distanceKm;
    t->stops[1].dayNumber = 1;

    struct { int idx; const char* code; const char* label; int seats; int fare; char prefix; } cfg[5] = {
        {CLASS_SL, "SL", "Sleeper Class", slSeats, 550, 'S'},
        {CLASS_3A, "3A", "AC 3 Tier", a3Seats, 1450, 'B'},
        {CLASS_2A, "2A", "AC 2 Tier", a2Seats, 2100, 'A'},
        {CLASS_1A, "1A", "AC First Class", a1Seats, 3600, 'H'},
        {CLASS_CC, "CC", "AC Chair Car", ccSeats, 1100, 'C'}
    };
    int anyClass = 0;
    for (int i = 0; i < 5; i++) {
        if (cfg[i].seats > 0) {
            anyClass = 1;
            int cnt = cfg[i].seats > 24 ? 24 : cfg[i].seats;
            t->classes[cfg[i].idx].enabled = 1;
            snprintf(t->classes[cfg[i].idx].code, sizeof(t->classes[cfg[i].idx].code), "%s", cfg[i].code);
            snprintf(t->classes[cfg[i].idx].label, sizeof(t->classes[cfg[i].idx].label), "%s", cfg[i].label);
            t->classes[cfg[i].idx].totalSeats = cnt;
            t->classes[cfg[i].idx].baseFare = cfg[i].fare;

            for (int s = 1; s <= cnt; s++) {
                if (g_seat_count >= MAX_TRAINS * MAX_SEATS_PER_TRAIN) break;
                Seat* seat = &g_seats[g_seat_count++];
                memset(seat, 0, sizeof(Seat));
                seat->trainNumber = t->trainNumber;
                snprintf(seat->classCode, sizeof(seat->classCode), "%s", cfg[i].code);
                snprintf(seat->coach, sizeof(seat->coach), "%c%d", cfg[i].prefix, ((s - 1) / 12) + 1);
                seat->seatNumber = s;
                snprintf(seat->berthType, sizeof(seat->berthType), "%s", (s % 2 == 0) ? "UB" : "LB");
                seat->isBooked = 0;
            }
        }
    }
    if (!anyClass) {
        t->classes[CLASS_3A].enabled = 1;
        snprintf(t->classes[CLASS_3A].code, sizeof(t->classes[CLASS_3A].code), "3A");
        snprintf(t->classes[CLASS_3A].label, sizeof(t->classes[CLASS_3A].label), "AC 3 Tier");
        t->classes[CLASS_3A].totalSeats = 12;
        t->classes[CLASS_3A].baseFare = 1450;
        for (int s = 1; s <= 12; s++) {
            Seat* seat = &g_seats[g_seat_count++];
            memset(seat, 0, sizeof(Seat));
            seat->trainNumber = t->trainNumber;
            snprintf(seat->classCode, sizeof(seat->classCode), "3A");
            snprintf(seat->coach, sizeof(seat->coach), "B1");
            seat->seatNumber = s;
            snprintf(seat->berthType, sizeof(seat->berthType), "%s", (s % 2 == 0) ? "UB" : "LB");
        }
    }

    snprintf(t->sourceUrl, sizeof(t->sourceUrl), "Admin Demonstration Entry");
    fm_get_timestamp(t->lastVerified, sizeof(t->lastVerified));
    t->isDemoData = 1;
    t->active = 1;

    fm_save_trains();
    fm_save_seats();

    char msg[180];
    snprintf(msg, sizeof(msg), "Admin added train %d (%s: %s -> %s)", t->trainNumber, t->trainName, t->sourceCode, t->destCode);
    fm_log_activity("TRAIN_UPDATE", t->trainNumber, 0, "INFO", msg);
    return 1;
}

int train_admin_delete(int trainNumber) {
    int idx = ss_linear_search_train(g_trains, g_train_count, trainNumber);
    if (idx == -1) return 0;
    g_trains[idx].active = 0;
    fm_save_trains();
    char msg[180];
    snprintf(msg, sizeof(msg), "Admin removed train %d (%s)", trainNumber, g_trains[idx].trainName);
    fm_log_activity("TRAIN_UPDATE", trainNumber, 0, "INFO", msg);
    return 1;
}

int station_admin_add(const char* code, const char* name, const char* state, double mapX, double mapY, char* errBuf, int errCap) {
    if (!code || !code[0] || !name || !name[0]) {
        snprintf(errBuf, (size_t)errCap, "Station code and name are required.");
        return 0;
    }
    for (int i = 0; i < g_station_count; i++) {
        if (g_stations[i].active && strcmp(g_stations[i].code, code) == 0) {
            snprintf(errBuf, (size_t)errCap, "Station code %s already exists.", code);
            return 0;
        }
    }
    if (g_station_count >= MAX_STATIONS) {
        snprintf(errBuf, (size_t)errCap, "Maximum station capacity reached.");
        return 0;
    }
    Station* st = &g_stations[g_station_count++];
    memset(st, 0, sizeof(Station));
    st->id = g_station_count;
    snprintf(st->code, sizeof(st->code), "%s", code);
    snprintf(st->name, sizeof(st->name), "%s", name);
    snprintf(st->state, sizeof(st->state), "%s", (state && state[0]) ? state : "India");
    st->mapX = (mapX > 0) ? mapX : 450.0;
    st->mapY = (mapY > 0) ? mapY : 300.0;
    st->active = 1;
    fm_save_stations();
    return 1;
}
