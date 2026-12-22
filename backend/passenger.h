#ifndef RAAHI_PASSENGER_H
#define RAAHI_PASSENGER_H

#include "models.h"
#include "json_handler.h"

/* Linked List operations for dynamic Passenger records */
void passenger_list_init(PassengerList *list);
void passenger_list_clear(PassengerList *list);
Passenger *passenger_list_append(PassengerList *list, const Passenger *p);
Passenger *passenger_find_by_id(AppState *app, int passengerId);
void passengers_to_json(const AppState *app, const char *query, StrBuf *out);

#endif /* RAAHI_PASSENGER_H */
