#ifndef RAAHI_WAITING_LIST_H
#define RAAHI_WAITING_LIST_H

#include "models.h"

/* Enqueue passenger into FIFO waiting list queue for (trainNumber, classCode) */
int wl_enqueue(int pnr, int trainNumber, const char* classCode, const char* journeyDate,
               int passengerId, const char* passengerName, const char* wlCategory);

/* Recalculate 1-based queue positions for a specific trainNumber + classCode */
void wl_recalculate_positions(int trainNumber, const char* classCode);

/* Dequeue (FIFO front) and promote the next eligible waiting list passenger when a seat frees up.
   Returns 1 if a passenger was promoted (filling outPromotedPnr and outPromotedName), 0 if queue empty. */
int wl_promote_next(int trainNumber, const char* classCode, const char* coach, int seatNumber,
                    const char* berthAllocated, int* outPromotedPnr, char* outPromotedName, int nameCap);

/* Remove a specific PNR from waiting list (e.g. if user cancels a WL ticket directly) */
int wl_remove_by_pnr(int pnr);

/* Count active WL entries for a train + class */
int wl_count_for_train_class(int trainNumber, const char* classCode);

#endif /* RAAHI_WAITING_LIST_H */
