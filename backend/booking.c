#include "booking.h"
#include "file_manager.h"
#include "train.h"
#include "waiting_list.h"
#include "search_sort.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

Reservation* booking_find_by_pnr(int pnr) {
    for (int i = 0; i < g_reservation_count; i++) {
        if (g_reservations[i].active && g_reservations[i].pnr == pnr) {
            return &g_reservations[i];
        }
    }
    return NULL;
}

static int generate_next_pnr(void) {
    int maxPnr = 45218010;
    for (int i = 0; i < g_reservation_count; i++) {
        if (g_reservations[i].pnr > maxPnr) maxPnr = g_reservations[i].pnr;
    }
    return maxPnr + 1;
}

static int generate_next_booking_id(void) {
    int maxId = 7000;
    for (int i = 0; i < g_reservation_count; i++) {
        if (g_reservations[i].bookingId > maxId) maxId = g_reservations[i].bookingId;
    }
    return maxId + 1;
}

static int generate_next_passenger_id(void) {
    int maxId = 1000;
    for (int i = 0; i < g_passenger_count; i++) {
        if (g_passengers[i].passengerId > maxId) maxId = g_passengers[i].passengerId;
    }
    return maxId + 1;
}

static int is_valid_iso_date(const char* d) {
    if (!d || strlen(d) != 10) return 0;
    if (d[4] != '-' || d[7] != '-') return 0;
    int y = atoi(d), m = atoi(d + 5), day = atoi(d + 8);
    if (y < 2024 || y > 2100 || m < 1 || m > 12 || day < 1 || day > 31) return 0;
    return 1;
}

int booking_create(int trainNumber, const char* classCode, const char* journeyDate,
                   const char* passengerName, int age, const char* gender,
                   const char* berthPref, const char* contact,
                   int preferredSeatNum, const char* wlCategory,
                   Reservation* outRes, char* errBuf, int errCap) {
    /* Server-side validation */
    if (!passengerName || strlen(passengerName) < 2) {
        snprintf(errBuf, (size_t)errCap, "Passenger name must be at least 2 characters.");
        return 0;
    }
    if (age < 1 || age > 120) {
        snprintf(errBuf, (size_t)errCap, "Passenger age must be between 1 and 120.");
        return 0;
    }
    if (!is_valid_iso_date(journeyDate)) {
        snprintf(errBuf, (size_t)errCap, "Valid journey date (YYYY-MM-DD) is required.");
        return 0;
    }
    if (!classCode || !classCode[0]) {
        snprintf(errBuf, (size_t)errCap, "Travel class is required.");
        return 0;
    }

    int tIdx = ss_linear_search_train(g_trains, g_train_count, trainNumber);
    if (tIdx == -1) {
        snprintf(errBuf, (size_t)errCap, "Train %d not found.", trainNumber);
        return 0;
    }
    Train* tr = &g_trains[tIdx];

    int fare = 0;
    int classValid = 0;
    for (int c = 0; c < MAX_CLASSES; c++) {
        if (tr->classes[c].enabled && strcmp(tr->classes[c].code, classCode) == 0) {
            classValid = 1;
            fare = tr->classes[c].baseFare;
            break;
        }
    }
    if (!classValid) {
        snprintf(errBuf, (size_t)errCap, "Class %s is not available on train %d.", classCode, trainNumber);
        return 0;
    }

    /* Prevent duplicate active booking for same passenger name + train + date + class */
    for (int i = 0; i < g_reservation_count; i++) {
        Reservation* existing = &g_reservations[i];
        if (existing->active &&
            strcmp(existing->status, "CAN") != 0 &&
            existing->trainNumber == trainNumber &&
            strcmp(existing->classCode, classCode) == 0 &&
            strcmp(existing->journeyDate, journeyDate) == 0 &&
            ss_str_contains_ci(existing->passengerName, passengerName) &&
            strlen(existing->passengerName) == strlen(passengerName)) {
            snprintf(errBuf, (size_t)errCap,
                     "Duplicate booking prevented: %s already has an active reservation (PNR %d) on Train %d for %s.",
                     passengerName, existing->pnr, trainNumber, journeyDate);
            return 0;
        }
    }

    if (g_reservation_count >= MAX_RESERVATIONS || g_passenger_count >= MAX_PASSENGERS) {
        snprintf(errBuf, (size_t)errCap, "Reservation storage capacity reached.");
        return 0;
    }

    /* Create Passenger record */
    Passenger* pax = &g_passengers[g_passenger_count++];
    memset(pax, 0, sizeof(Passenger));
    pax->passengerId = generate_next_passenger_id();
    snprintf(pax->name, sizeof(pax->name), "%s", passengerName);
    pax->age = age;
    snprintf(pax->gender, sizeof(pax->gender), "%s", (gender && gender[0]) ? gender : "Other");
    snprintf(pax->berthPref, sizeof(pax->berthPref), "%s", (berthPref && berthPref[0]) ? berthPref : "No Preference");
    snprintf(pax->contact, sizeof(pax->contact), "%s", (contact && contact[0]) ? contact : "N/A");
    pax->active = 1;

    /* Create Reservation record */
    Reservation* res = &g_reservations[g_reservation_count++];
    memset(res, 0, sizeof(Reservation));
    res->pnr = generate_next_pnr();
    res->bookingId = generate_next_booking_id();
    res->trainNumber = trainNumber;
    snprintf(res->trainName, sizeof(res->trainName), "%s", tr->trainName);
    snprintf(res->sourceCode, sizeof(res->sourceCode), "%s", tr->sourceCode);
    snprintf(res->destCode, sizeof(res->destCode), "%s", tr->destCode);
    snprintf(res->journeyDate, sizeof(res->journeyDate), "%s", journeyDate);
    snprintf(res->classCode, sizeof(res->classCode), "%s", classCode);
    res->passengerId = pax->passengerId;
    snprintf(res->passengerName, sizeof(res->passengerName), "%s", pax->name);
    res->passengerAge = pax->age;
    snprintf(res->passengerGender, sizeof(res->passengerGender), "%s", pax->gender);
    snprintf(res->berthPref, sizeof(res->berthPref), "%s", pax->berthPref);
    res->fare = fare;
    fm_get_timestamp(res->bookedAt, sizeof(res->bookedAt));
    memcpy(res->updatedAt, res->bookedAt, sizeof(res->updatedAt));
    res->active = 1;

    /* Attempt Seat Allocation */
    int seatIdx = -1;
    if (preferredSeatNum > 0) {
        for (int s = 0; s < g_seat_count; s++) {
            if (g_seats[s].trainNumber == trainNumber &&
                strcmp(g_seats[s].classCode, classCode) == 0 &&
                g_seats[s].seatNumber == preferredSeatNum) {
                if (g_seats[s].isBooked) {
                    /* Rollback passenger & reservation before returning error */
                    g_passenger_count--;
                    g_reservation_count--;
                    snprintf(errBuf, (size_t)errCap,
                             "Seat %s/%d is already occupied (PNR %d). Choose another seat.",
                             g_seats[s].coach, preferredSeatNum, g_seats[s].pnr);
                    return 0;
                }
                seatIdx = s;
                break;
            }
        }
    }

    /* Try matching berth preference if no specific seat selected */
    if (seatIdx == -1 && berthPref && berthPref[0] && strcmp(berthPref, "No Preference") != 0) {
        for (int s = 0; s < g_seat_count; s++) {
            if (g_seats[s].trainNumber == trainNumber &&
                strcmp(g_seats[s].classCode, classCode) == 0 &&
                !g_seats[s].isBooked &&
                strcmp(g_seats[s].berthType, berthPref) == 0) {
                seatIdx = s;
                break;
            }
        }
    }

    /* Otherwise pick first available seat in that train & class */
    if (seatIdx == -1) {
        for (int s = 0; s < g_seat_count; s++) {
            if (g_seats[s].trainNumber == trainNumber &&
                strcmp(g_seats[s].classCode, classCode) == 0 &&
                !g_seats[s].isBooked) {
                seatIdx = s;
                break;
            }
        }
    }

    if (seatIdx != -1) {
        /* Confirmed allocation */
        g_seats[seatIdx].isBooked = 1;
        g_seats[seatIdx].pnr = res->pnr;
        snprintf(g_seats[seatIdx].passengerName, sizeof(g_seats[seatIdx].passengerName), "%s", res->passengerName);
        snprintf(g_seats[seatIdx].journeyDate, sizeof(g_seats[seatIdx].journeyDate), "%s", res->journeyDate);

        snprintf(res->status, sizeof(res->status), "CNF");
        snprintf(res->wlCategory, sizeof(res->wlCategory), "NONE");
        snprintf(res->coach, sizeof(res->coach), "%s", g_seats[seatIdx].coach);
        res->seatNumber = g_seats[seatIdx].seatNumber;
        snprintf(res->berthAllocated, sizeof(res->berthAllocated), "%s", g_seats[seatIdx].berthType);

        char msg[180];
        snprintf(msg, sizeof(msg), "Confirmed booking PNR %d for %s on Train %d (%s/%d)",
                 res->pnr, res->passengerName, trainNumber, res->coach, res->seatNumber);
        fm_log_activity("BOOKING", trainNumber, res->pnr, "CNF", msg);
    } else {
        /* Class full -> Enqueue into FIFO Waiting List */
        const char* cat = (wlCategory && wlCategory[0]) ? wlCategory : "GNWL";
        int wlPos = wl_enqueue(res->pnr, trainNumber, classCode, journeyDate,
                               pax->passengerId, pax->name, cat);
        if (wlPos < 0) {
            g_passenger_count--;
            g_reservation_count--;
            snprintf(errBuf, (size_t)errCap, "Waiting list queue is full.");
            return 0;
        }
        snprintf(res->status, sizeof(res->status), "WL");
        snprintf(res->wlCategory, sizeof(res->wlCategory), "%s", cat);
        snprintf(res->coach, sizeof(res->coach), "WL");
        res->seatNumber = 0;
        snprintf(res->berthAllocated, sizeof(res->berthAllocated), "%s %d", cat, wlPos);
        res->initialWlPos = wlPos;
        res->currentWlPos = wlPos;

        char msg[180];
        snprintf(msg, sizeof(msg), "PNR %d (%s) added to %s #%d on Train %d (%s full)",
                 res->pnr, res->passengerName, cat, wlPos, trainNumber, classCode);
        fm_log_activity("BOOKING", trainNumber, res->pnr, "WL", msg);
    }

    fm_save_passengers();
    fm_save_reservations();
    fm_save_seats();

    if (outRes) *outRes = *res;
    return 1;
}

int booking_cancel(int pnr, Cancellation* outCan, char* errBuf, int errCap) {
    Reservation* res = booking_find_by_pnr(pnr);
    if (!res) {
        snprintf(errBuf, (size_t)errCap, "PNR %d not found.", pnr);
        return 0;
    }
    if (strcmp(res->status, "CAN") == 0) {
        snprintf(errBuf, (size_t)errCap, "PNR %d is already cancelled.", pnr);
        return 0;
    }

    int wasConfirmed = (strcmp(res->status, "CNF") == 0);
    char freedCoach[8] = "";
    int freedSeat = res->seatNumber;
    char freedBerth[16] = "";
    snprintf(freedCoach, sizeof(freedCoach), "%s", res->coach);
    snprintf(freedBerth, sizeof(freedBerth), "%s", res->berthAllocated);

    /* Update reservation status */
    snprintf(res->status, sizeof(res->status), "CAN");
    fm_get_timestamp(res->updatedAt, sizeof(res->updatedAt));

    int promotedPnr = 0;
    char promotedName[64] = "";

    if (wasConfirmed && freedSeat > 0) {
        /* Release seat */
        for (int s = 0; s < g_seat_count; s++) {
            if (g_seats[s].trainNumber == res->trainNumber &&
                strcmp(g_seats[s].classCode, res->classCode) == 0 &&
                g_seats[s].seatNumber == freedSeat) {
                g_seats[s].isBooked = 0;
                g_seats[s].pnr = 0;
                g_seats[s].passengerName[0] = '\0';
                g_seats[s].journeyDate[0] = '\0';
                break;
            }
        }
        /* Trigger FIFO waiting list promotion */
        wl_promote_next(res->trainNumber, res->classCode, freedCoach, freedSeat,
                        freedBerth, &promotedPnr, promotedName, sizeof(promotedName));
    } else {
        /* Remove from waiting list if it was WL */
        wl_remove_by_pnr(pnr);
    }

    /* Record cancellation */
    Cancellation can;
    memset(&can, 0, sizeof(Cancellation));
    can.cancellationId = g_cancellation_count + 1;
    can.pnr = pnr;
    can.trainNumber = res->trainNumber;
    snprintf(can.trainName, sizeof(can.trainName), "%s", res->trainName);
    snprintf(can.passengerName, sizeof(can.passengerName), "%s", res->passengerName);
    snprintf(can.classCode, sizeof(can.classCode), "%s", res->classCode);
    snprintf(can.coach, sizeof(can.coach), "%s", freedCoach);
    can.seatNumber = freedSeat;
    can.promotedPnr = promotedPnr;
    snprintf(can.promotedName, sizeof(can.promotedName), "%s", promotedName);
    fm_get_timestamp(can.cancelledAt, sizeof(can.cancelledAt));

    if (g_cancellation_count < MAX_CANCELLATIONS) {
        g_cancellations[g_cancellation_count++] = can;
    }

    fm_save_reservations();
    fm_save_seats();
    fm_save_cancellations();

    char msg[180];
    if (promotedPnr > 0) {
        snprintf(msg, sizeof(msg), "PNR %d cancelled; seat %s/%d reassigned to promoted PNR %d (%s)",
                 pnr, freedCoach, freedSeat, promotedPnr, promotedName);
    } else {
        snprintf(msg, sizeof(msg), "PNR %d (%s) cancelled on Train %d",
                 pnr, res->passengerName, res->trainNumber);
    }
    fm_log_activity("CANCELLATION", res->trainNumber, pnr, "CAN", msg);

    if (outCan) *outCan = can;
    return 1;
}

void booking_to_json(const Reservation* r, JsonBuf* jb) {
    jbuf_append(jb, "{");
    jbuf_appendf(jb, "\"pnr\":%d,\"bookingId\":%d,\"trainNumber\":%d,", r->pnr, r->bookingId, r->trainNumber);
    jbuf_append(jb, "\"trainName\":"); jbuf_append_escaped(jb, r->trainName); jbuf_append(jb, ",");
    jbuf_append(jb, "\"sourceCode\":"); jbuf_append_escaped(jb, r->sourceCode); jbuf_append(jb, ",");
    jbuf_append(jb, "\"destCode\":"); jbuf_append_escaped(jb, r->destCode); jbuf_append(jb, ",");
    jbuf_append(jb, "\"journeyDate\":"); jbuf_append_escaped(jb, r->journeyDate); jbuf_append(jb, ",");
    jbuf_append(jb, "\"classCode\":"); jbuf_append_escaped(jb, r->classCode); jbuf_append(jb, ",");
    jbuf_appendf(jb, "\"passengerId\":%d,", r->passengerId);
    jbuf_append(jb, "\"passengerName\":"); jbuf_append_escaped(jb, r->passengerName); jbuf_append(jb, ",");
    jbuf_appendf(jb, "\"passengerAge\":%d,", r->passengerAge);
    jbuf_append(jb, "\"passengerGender\":"); jbuf_append_escaped(jb, r->passengerGender); jbuf_append(jb, ",");
    jbuf_append(jb, "\"berthPref\":"); jbuf_append_escaped(jb, r->berthPref); jbuf_append(jb, ",");
    jbuf_append(jb, "\"coach\":"); jbuf_append_escaped(jb, r->coach); jbuf_append(jb, ",");
    jbuf_appendf(jb, "\"seatNumber\":%d,", r->seatNumber);
    jbuf_append(jb, "\"berthAllocated\":"); jbuf_append_escaped(jb, r->berthAllocated); jbuf_append(jb, ",");
    jbuf_append(jb, "\"status\":"); jbuf_append_escaped(jb, r->status); jbuf_append(jb, ",");
    jbuf_append(jb, "\"wlCategory\":"); jbuf_append_escaped(jb, r->wlCategory); jbuf_append(jb, ",");
    jbuf_appendf(jb, "\"initialWlPos\":%d,\"currentWlPos\":%d,\"fare\":%d,", r->initialWlPos, r->currentWlPos, r->fare);
    jbuf_append(jb, "\"bookedAt\":"); jbuf_append_escaped(jb, r->bookedAt); jbuf_append(jb, ",");
    jbuf_append(jb, "\"updatedAt\":"); jbuf_append_escaped(jb, r->updatedAt);
    jbuf_append(jb, "}");
}

ReservationLLNode* booking_build_linked_list(void) {
    ReservationLLNode* head = NULL;
    ReservationLLNode* tail = NULL;
    for (int i = 0; i < g_reservation_count; i++) {
        if (!g_reservations[i].active) continue;
        ReservationLLNode* node = (ReservationLLNode*)malloc(sizeof(ReservationLLNode));
        if (!node) break;
        node->data = g_reservations[i];
        node->next = NULL;
        if (!head) {
            head = node;
            tail = node;
        } else {
            tail->next = node;
            tail = node;
        }
    }
    return head;
}

void booking_free_linked_list(ReservationLLNode* head) {
    ReservationLLNode* curr = head;
    while (curr) {
        ReservationLLNode* next = curr->next;
        free(curr);
        curr = next;
    }
}
