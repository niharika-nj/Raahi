#ifndef RAAHI_MODELS_H
#define RAAHI_MODELS_H

#include <stdint.h>

#define MAX_TRAINS 64
#define MAX_STATIONS 64
#define MAX_STOPS 16
#define MAX_CLASSES 5
#define MAX_COACHES_PER_CLASS 4
#define SEATS_PER_COACH 24
#define MAX_SEATS_PER_TRAIN 120
#define MAX_PASSENGERS 512
#define MAX_RESERVATIONS 512
#define MAX_WAITING_LIST 256
#define MAX_CANCELLATIONS 256
#define MAX_ACTIVITY 256

/* Travel classes */
typedef enum {
    CLASS_SL = 0,   /* Sleeper */
    CLASS_3A = 1,   /* AC 3 Tier */
    CLASS_2A = 2,   /* AC 2 Tier */
    CLASS_1A = 3,   /* AC First Class */
    CLASS_CC = 4    /* AC Chair Car */
} TravelClass;

/* Reservation / Waiting List Status */
typedef enum {
    STATUS_CNF = 0,   /* Confirmed */
    STATUS_RAC = 1,   /* Reservation Against Cancellation (academic label) */
    STATUS_WL  = 2,   /* Waiting List */
    STATUS_CAN = 3    /* Cancelled */
} ReservationStatus;

/* Station record (stored in stations.dat) */
typedef struct {
    int id;
    char code[12];
    char name[64];
    char state[40];
    double mapX;      /* Normalized SVG coordinate 0..1000 */
    double mapY;      /* Normalized SVG coordinate 0..620 */
    int active;
} Station;

/* Intermediate route stop */
typedef struct {
    char stationCode[12];
    char stationName[64];
    char arrivalTime[12];
    char departureTime[12];
    int haltMinutes;
    int distanceKm;
    int dayNumber;
} RouteStop;

/* Class configuration per train */
typedef struct {
    int enabled;
    char code[8];       /* SL, 3A, 2A, 1A, CC */
    char label[32];
    int totalSeats;
    int baseFare;
} ClassConfig;

/* Train record (stored in trains.dat) */
typedef struct {
    int id;
    int trainNumber;
    char trainName[80];
    char trainType[32];     /* Rajdhani, Shatabdi, Express, Superfast */
    char sourceCode[12];
    char sourceName[64];
    char destCode[12];
    char destName[64];
    char departureTime[12];
    char arrivalTime[12];
    char duration[20];
    int distanceKm;
    char runningDays[32];   /* e.g. "Daily" or "Mon,Wed,Fri" */
    int stopCount;
    RouteStop stops[MAX_STOPS];
    ClassConfig classes[MAX_CLASSES];
    char sourceUrl[128];
    char lastVerified[20];
    int isDemoData;         /* 0 = official reference schedule, 1 = demo/admin added */
    int active;
} Train;

/* Seat record (stored in seats.dat) */
typedef struct {
    int trainNumber;
    char classCode[8];
    char coach[8];          /* e.g., S1, B1, A1, H1, C1 */
    int seatNumber;         /* 1..24 */
    char berthType[16];     /* LB, MB, UB, SL, SU, WS, MS, AS */
    int isBooked;           /* 0 = available, 1 = booked */
    int pnr;                /* 0 if available */
    char passengerName[64];
    char journeyDate[16];
} Seat;

/* Passenger record (stored in passengers.dat) */
typedef struct {
    int passengerId;
    char name[64];
    int age;
    char gender[12];
    char berthPref[16];
    char contact[32];
    int active;
} Passenger;

/* Reservation record (stored in reservations.dat) */
typedef struct {
    int pnr;
    int bookingId;
    int trainNumber;
    char trainName[80];
    char sourceCode[12];
    char destCode[12];
    char journeyDate[16];
    char classCode[8];
    int passengerId;
    char passengerName[64];
    int passengerAge;
    char passengerGender[12];
    char berthPref[16];
    char coach[8];
    int seatNumber;
    char berthAllocated[16];
    char status[16];        /* CNF, WL, CAN */
    char wlCategory[12];    /* GNWL, RLWL, PQWL, TQWL, or NONE */
    int initialWlPos;
    int currentWlPos;
    int fare;
    char bookedAt[32];
    char updatedAt[32];
    int active;
} Reservation;

/* FIFO Waiting List Queue Node (stored in waiting_list.dat) */
typedef struct {
    int pnr;
    int trainNumber;
    char classCode[8];
    char journeyDate[16];
    int passengerId;
    char passengerName[64];
    char wlCategory[12];
    int initialPosition;
    int currentPosition;
    char enqueuedAt[32];
    int active;
} WaitingNode;

/* Cancellation record (stored in cancellations.dat) */
typedef struct {
    int cancellationId;
    int pnr;
    int trainNumber;
    char trainName[80];
    char passengerName[64];
    char classCode[8];
    char coach[8];
    int seatNumber;
    int promotedPnr;        /* 0 if no WL passenger promoted */
    char promotedName[64];
    char cancelledAt[32];
} Cancellation;

/* Activity feed event (stored in activity.dat) */
typedef struct {
    int id;
    char timestamp[32];
    char eventType[24];     /* BOOKING, CANCELLATION, PROMOTION, TRAIN_UPDATE, SEAT_ALLOC */
    int trainNumber;
    int pnr;
    char status[16];        /* CNF, WL, CAN, INFO */
    char description[180];
} ActivityEvent;

/* Linked List Node for dynamic in-memory reservation traversal demonstration */
typedef struct ReservationLLNode {
    Reservation data;
    struct ReservationLLNode* next;
} ReservationLLNode;

#endif /* RAAHI_MODELS_H */
