#ifndef RAAHI_TRAIN_H
#define RAAHI_TRAIN_H

#include "models.h"
#include "json_handler.h"

/* Count available (unbooked) seats for a train & class (or all classes if classCode is NULL/empty) */
int train_count_available_seats(int trainNumber, const char* classCode);

/* Count total seats across all active trains */
int train_total_available_seats_all(void);

/* Check if a train serves source -> destination (either endpoints or intermediate stops in order) */
int train_matches_route(const Train* t, const char* fromCode, const char* toCode);

/* Append train JSON object to JsonBuf */
void train_to_json(const Train* t, JsonBuf* jb);

/* Admin operations */
int train_admin_add(int trainNumber, const char* trainName, const char* trainType,
                    const char* sourceCode, const char* destCode,
                    const char* depTime, const char* arrTime, const char* duration,
                    int distanceKm, const char* runningDays,
                    int slSeats, int a3Seats, int a2Seats, int a1Seats, int ccSeats,
                    char* errBuf, int errCap);

int train_admin_delete(int trainNumber);

int station_admin_add(const char* code, const char* name, const char* state, double mapX, double mapY, char* errBuf, int errCap);

#endif /* RAAHI_TRAIN_H */
