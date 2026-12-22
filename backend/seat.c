#include "seat.h"
#include "train.h"
#include "passenger.h"
#include <stdio.h>
#include <string.h>

static const char *berth_for_seat(const char *classCode, int seatNo) {
    if (raahi_str_ieq(classCode, "CC") || raahi_str_ieq(classCode, "EC")) {
        int r = (seatNo - 1) % 3;
        return r == 0 ? "WS" : (r == 1 ? "MS" : "AS");
    }
    if (raahi_str_ieq(classCode, "1A")) {
        return (seatNo % 2 == 1) ? "LB" : "UB";
    }
    if (raahi_str_ieq(classCode, "2A")) {
        int r = (seatNo - 1) % 6;
        if (r == 0 || r == 2) return "LB";
        if (r == 1 || r == 3) return "UB";
        return r == 4 ? "SL" : "SU";
    }
    /* 3A, 3E, SL */
    int r = (seatNo - 1) % 8;
    if (r == 0 || r == 3) return "LB";
    if (r == 1 || r == 4) return "MB";
    if (r == 2 || r == 5) return "UB";
    return r == 6 ? "SL" : "SU";
}

void seat_init_for_train(AppState *app, const Train *t) {
    if (!t) return;
    for (int c = 0; c < t->classCount; c++) {
        const TrainClass *tc = &t->classes[c];
        int total = tc->totalSeats > MAX_COACH_SEATS ? MAX_COACH_SEATS : tc->totalSeats;
        for (int s = 1; s <= total; s++) {
            if (seat_find_index(app, t->trainNumber, tc->classCode, s) >= 0) continue;
            if (app->seatCount >= MAX_SEATS) return;
            Seat *seat = &app->seats[app->seatCount++];
            memset(seat, 0, sizeof(*seat));
            seat->trainNumber = t->trainNumber;
            raahi_str_copy(seat->classCode, tc->classCode, sizeof(seat->classCode));
            raahi_str_copy(seat->coach, tc->coachPrefix, sizeof(seat->coach));
            seat->seatNumber = s;
            raahi_str_copy(seat->berthType, berth_for_seat(tc->classCode, s), sizeof(seat->berthType));
            seat->status = SEAT_AVAILABLE;
            seat->pnr = 0;
            seat->passengerId = 0;
        }
    }
}

int seat_find_index(const AppState *app, int trainNumber, const char *classCode, int seatNumber) {
    for (int i = 0; i < app->seatCount; i++) {
        if (app->seats[i].trainNumber == trainNumber &&
            app->seats[i].seatNumber == seatNumber &&
            raahi_str_ieq(app->seats[i].classCode, classCode)) {
            return i;
        }
    }
    return -1;
}

void seat_counts_for_class(const AppState *app, int trainNumber, const char *classCode,
                           int *available, int *booked, int *rac) {
    int a = 0, b = 0, r = 0;
    for (int i = 0; i < app->seatCount; i++) {
        const Seat *s = &app->seats[i];
        if (s->trainNumber == trainNumber && raahi_str_ieq(s->classCode, classCode)) {
            if (s->status == SEAT_AVAILABLE) a++;
            else if (s->status == SEAT_BOOKED) b++;
            else if (s->status == SEAT_RAC) r++;
        }
    }
    if (available) *available = a;
    if (booked) *booked = b;
    if (rac) *rac = r;
}

int seat_allocate_preferred(AppState *app, int trainNumber, const char *classCode,
                             const char *berthPref, int requestedSeat,
                             int64_t pnr, int passengerId, char *outCoach, int *outSeatNo) {
    /* 1. Try explicit requested seat if available */
    if (requestedSeat > 0) {
        int idx = seat_find_index(app, trainNumber, classCode, requestedSeat);
        if (idx >= 0 && app->seats[idx].status == SEAT_AVAILABLE) {
            Seat *s = &app->seats[idx];
            s->status = SEAT_BOOKED;
            s->pnr = pnr;
            s->passengerId = passengerId;
            if (outCoach) raahi_str_copy(outCoach, s->coach, 8);
            if (outSeatNo) *outSeatNo = s->seatNumber;
            return 1;
        }
        return -1; /* Requested seat unavailable / duplicate prevention */
    }

    /* 2. Try matching berth preference */
    if (berthPref && *berthPref && !raahi_str_ieq(berthPref, "No Pref")) {
        for (int i = 0; i < app->seatCount; i++) {
            Seat *s = &app->seats[i];
            if (s->trainNumber == trainNumber &&
                raahi_str_ieq(s->classCode, classCode) &&
                s->status == SEAT_AVAILABLE &&
                raahi_str_ieq(s->berthType, berthPref)) {
                s->status = SEAT_BOOKED;
                s->pnr = pnr;
                s->passengerId = passengerId;
                if (outCoach) raahi_str_copy(outCoach, s->coach, 8);
                if (outSeatNo) *outSeatNo = s->seatNumber;
                return 1;
            }
        }
    }

    /* 3. First available seat */
    for (int i = 0; i < app->seatCount; i++) {
        Seat *s = &app->seats[i];
        if (s->trainNumber == trainNumber &&
            raahi_str_ieq(s->classCode, classCode) &&
            s->status == SEAT_AVAILABLE) {
            s->status = SEAT_BOOKED;
            s->pnr = pnr;
            s->passengerId = passengerId;
            if (outCoach) raahi_str_copy(outCoach, s->coach, 8);
            if (outSeatNo) *outSeatNo = s->seatNumber;
            return 1;
        }
    }
    return 0; /* Full */
}

int seat_release(AppState *app, int trainNumber, const char *classCode, int seatNumber) {
    int idx = seat_find_index(app, trainNumber, classCode, seatNumber);
    if (idx < 0) return -1;
    app->seats[idx].status = SEAT_AVAILABLE;
    app->seats[idx].pnr = 0;
    app->seats[idx].passengerId = 0;
    return 0;
}

void seats_to_json(const AppState *app, int trainNumber, const char *classCode, StrBuf *out) {
    int tIdx = train_find_index(app, trainNumber);
    int avail = 0, booked = 0, rac = 0;
    seat_counts_for_class(app, trainNumber, classCode, &avail, &booked, &rac);

    sb_append_fmt(out, "{\"trainNumber\":%d,\"trainName\":", trainNumber);
    sb_append_json_str(out, tIdx >= 0 ? app->trains[tIdx].trainName : "Unknown");
    sb_append_str(out, ",\"classCode\":");
    sb_append_json_str(out, classCode);
    sb_append_fmt(out, ",\"available\":%d,\"booked\":%d,\"rac\":%d,\"seats\":[", avail, booked, rac);

    int first = 1;
    for (int i = 0; i < app->seatCount; i++) {
        const Seat *s = &app->seats[i];
        if (s->trainNumber == trainNumber && raahi_str_ieq(s->classCode, classCode)) {
            if (!first) sb_append_char(out, ',');
            first = 0;
            const char *st = s->status == SEAT_AVAILABLE ? "AVAILABLE" :
                             (s->status == SEAT_BOOKED ? "BOOKED" : "RAC");
            Passenger *p = s->passengerId > 0 ? passenger_find_by_id((AppState *)app, s->passengerId) : NULL;
            sb_append_fmt(out, "{\"seatNumber\":%d,\"coach\":", s->seatNumber);
            sb_append_json_str(out, s->coach);
            sb_append_str(out, ",\"berthType\":");
            sb_append_json_str(out, s->berthType);
            sb_append_str(out, ",\"status\":");
            sb_append_json_str(out, st);
            sb_append_fmt(out, ",\"pnr\":%lld,\"passengerName\":", (long long)s->pnr);
            sb_append_json_str(out, p ? p->name : "");
            sb_append_char(out, '}');
        }
    }
    sb_append_str(out, "]}");
}
