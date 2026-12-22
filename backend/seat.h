#ifndef RAAHI_SEAT_H
#define RAAHI_SEAT_H

#include "models.h"
#include "json_handler.h"

void seat_init_for_train(AppState *app, const Train *t);
int  seat_find_index(const AppState *app, int trainNumber, const char *classCode, int seatNumber);
void seat_counts_for_class(const AppState *app, int trainNumber, const char *classCode,
                           int *available, int *booked, int *rac);
int  seat_allocate_preferred(AppState *app, int trainNumber, const char *classCode,
                             const char *berthPref, int requestedSeat,
                             int64_t pnr, int passengerId, char *outCoach, int *outSeatNo);
int  seat_release(AppState *app, int trainNumber, const char *classCode, int seatNumber);
void seats_to_json(const AppState *app, int trainNumber, const char *classCode, StrBuf *out);

#endif /* RAAHI_SEAT_H */
