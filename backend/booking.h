#ifndef RAAHI_BOOKING_H
#define RAAHI_BOOKING_H

#include "models.h"
#include "json_handler.h"

/* Create a reservation (allocates seat if available, else enqueues into FIFO waiting list).
   Returns 1 on success (filling outRes), 0 on validation/error (filling errBuf). */
int booking_create(int trainNumber, const char* classCode, const char* journeyDate,
                   const char* passengerName, int age, const char* gender,
                   const char* berthPref, const char* contact,
                   int preferredSeatNum, const char* wlCategory,
                   Reservation* outRes, char* errBuf, int errCap);

/* Cancel a reservation by PNR. Releases seat if CNF and triggers FIFO waiting-list promotion.
   Returns 1 on success (filling outCan), 0 on error (filling errBuf). */
int booking_cancel(int pnr, Cancellation* outCan, char* errBuf, int errCap);

/* Find reservation by PNR */
Reservation* booking_find_by_pnr(int pnr);

/* Serialize reservation to JSON */
void booking_to_json(const Reservation* r, JsonBuf* jb);

/* Build & free dynamic singly linked list of active reservations (demonstrates Linked List in C) */
ReservationLLNode* booking_build_linked_list(void);
void booking_free_linked_list(ReservationLLNode* head);

#endif /* RAAHI_BOOKING_H */
