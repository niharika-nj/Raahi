#include "waiting_list.h"
#include "file_manager.h"
#include <stdio.h>
#include <string.h>

int wl_count_for_train_class(int trainNumber, const char* classCode) {
    int count = 0;
    for (int i = 0; i < g_waiting_count; i++) {
        if (g_waiting_list[i].active &&
            g_waiting_list[i].trainNumber == trainNumber &&
            strcmp(g_waiting_list[i].classCode, classCode) == 0) {
            count++;
        }
    }
    return count;
}

void wl_recalculate_positions(int trainNumber, const char* classCode) {
    int pos = 1;
    for (int i = 0; i < g_waiting_count; i++) {
        if (g_waiting_list[i].active &&
            g_waiting_list[i].trainNumber == trainNumber &&
            strcmp(g_waiting_list[i].classCode, classCode) == 0) {
            g_waiting_list[i].currentPosition = pos;
            /* Sync reservation record */
            for (int r = 0; r < g_reservation_count; r++) {
                if (g_reservations[r].active && g_reservations[r].pnr == g_waiting_list[i].pnr) {
                    g_reservations[r].currentWlPos = pos;
                    snprintf(g_reservations[r].berthAllocated, sizeof(g_reservations[r].berthAllocated), "WL %d", pos);
                    fm_get_timestamp(g_reservations[r].updatedAt, sizeof(g_reservations[r].updatedAt));
                    break;
                }
            }
            pos++;
        }
    }
    fm_save_waiting_list();
    fm_save_reservations();
}

int wl_enqueue(int pnr, int trainNumber, const char* classCode, const char* journeyDate,
               int passengerId, const char* passengerName, const char* wlCategory) {
    if (g_waiting_count >= MAX_WAITING_LIST) return -1;

    int pos = wl_count_for_train_class(trainNumber, classCode) + 1;
    WaitingNode* node = &g_waiting_list[g_waiting_count++];
    memset(node, 0, sizeof(WaitingNode));
    node->pnr = pnr;
    node->trainNumber = trainNumber;
    snprintf(node->classCode, sizeof(node->classCode), "%s", classCode);
    snprintf(node->journeyDate, sizeof(node->journeyDate), "%s", journeyDate);
    node->passengerId = passengerId;
    snprintf(node->passengerName, sizeof(node->passengerName), "%s", passengerName);
    snprintf(node->wlCategory, sizeof(node->wlCategory), "%s", (wlCategory && wlCategory[0]) ? wlCategory : "GNWL");
    node->initialPosition = pos;
    node->currentPosition = pos;
    fm_get_timestamp(node->enqueuedAt, sizeof(node->enqueuedAt));
    node->active = 1;

    fm_save_waiting_list();
    return pos;
}

int wl_promote_next(int trainNumber, const char* classCode, const char* coach, int seatNumber,
                    const char* berthAllocated, int* outPromotedPnr, char* outPromotedName, int nameCap) {
    if (outPromotedPnr) *outPromotedPnr = 0;
    if (outPromotedName && nameCap > 0) outPromotedName[0] = '\0';

    /* FIFO: find the first active node matching trainNumber + classCode */
    int frontIdx = -1;
    for (int i = 0; i < g_waiting_count; i++) {
        if (g_waiting_list[i].active &&
            g_waiting_list[i].trainNumber == trainNumber &&
            strcmp(g_waiting_list[i].classCode, classCode) == 0) {
            frontIdx = i;
            break;
        }
    }
    if (frontIdx == -1) return 0;

    WaitingNode promoted = g_waiting_list[frontIdx];

    /* Dequeue: shift remaining elements left (true FIFO queue dequeue) */
    for (int i = frontIdx; i < g_waiting_count - 1; i++) {
        g_waiting_list[i] = g_waiting_list[i + 1];
    }
    g_waiting_count--;

    /* Allocate the freed seat to the promoted passenger */
    for (int s = 0; s < g_seat_count; s++) {
        if (g_seats[s].trainNumber == trainNumber &&
            strcmp(g_seats[s].classCode, classCode) == 0 &&
            g_seats[s].seatNumber == seatNumber) {
            g_seats[s].isBooked = 1;
            g_seats[s].pnr = promoted.pnr;
            snprintf(g_seats[s].passengerName, sizeof(g_seats[s].passengerName), "%s", promoted.passengerName);
            snprintf(g_seats[s].journeyDate, sizeof(g_seats[s].journeyDate), "%s", promoted.journeyDate);
            break;
        }
    }

    /* Update reservation record from WL -> CNF */
    for (int r = 0; r < g_reservation_count; r++) {
        if (g_reservations[r].active && g_reservations[r].pnr == promoted.pnr) {
            snprintf(g_reservations[r].status, sizeof(g_reservations[r].status), "CNF");
            snprintf(g_reservations[r].coach, sizeof(g_reservations[r].coach), "%s", coach);
            g_reservations[r].seatNumber = seatNumber;
            snprintf(g_reservations[r].berthAllocated, sizeof(g_reservations[r].berthAllocated), "%s", berthAllocated);
            g_reservations[r].currentWlPos = 0;
            fm_get_timestamp(g_reservations[r].updatedAt, sizeof(g_reservations[r].updatedAt));
            break;
        }
    }

    wl_recalculate_positions(trainNumber, classCode);
    fm_save_seats();

    if (outPromotedPnr) *outPromotedPnr = promoted.pnr;
    if (outPromotedName && nameCap > 0) {
        snprintf(outPromotedName, (size_t)nameCap, "%s", promoted.passengerName);
    }

    char msg[180];
    snprintf(msg, sizeof(msg), "FIFO Promotion: PNR %d (%s) promoted from %s to CNF %s/%d",
             promoted.pnr, promoted.passengerName, promoted.wlCategory, coach, seatNumber);
    fm_log_activity("PROMOTION", trainNumber, promoted.pnr, "CNF", msg);

    return 1;
}

int wl_remove_by_pnr(int pnr) {
    int idx = -1;
    int trainNum = 0;
    char cls[8] = "";
    for (int i = 0; i < g_waiting_count; i++) {
        if (g_waiting_list[i].active && g_waiting_list[i].pnr == pnr) {
            idx = i;
            trainNum = g_waiting_list[i].trainNumber;
            snprintf(cls, sizeof(cls), "%s", g_waiting_list[i].classCode);
            break;
        }
    }
    if (idx == -1) return 0;

    for (int i = idx; i < g_waiting_count - 1; i++) {
        g_waiting_list[i] = g_waiting_list[i + 1];
    }
    g_waiting_count--;
    wl_recalculate_positions(trainNum, cls);
    return 1;
}
