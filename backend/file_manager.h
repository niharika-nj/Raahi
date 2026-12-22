#ifndef RAAHI_FILE_MANAGER_H
#define RAAHI_FILE_MANAGER_H

#include "models.h"

/* Global in-memory arrays backed by binary .dat files */
extern Station g_stations[MAX_STATIONS];
extern int g_station_count;

extern Train g_trains[MAX_TRAINS];
extern int g_train_count;

extern Seat g_seats[MAX_TRAINS * MAX_SEATS_PER_TRAIN];
extern int g_seat_count;

extern Passenger g_passengers[MAX_PASSENGERS];
extern int g_passenger_count;

extern Reservation g_reservations[MAX_RESERVATIONS];
extern int g_reservation_count;

extern WaitingNode g_waiting_list[MAX_WAITING_LIST];
extern int g_waiting_count;

extern Cancellation g_cancellations[MAX_CANCELLATIONS];
extern int g_cancellation_count;

extern ActivityEvent g_activity[MAX_ACTIVITY];
extern int g_activity_count;

/* Lifecycle & Persistence */
void fm_init_data_dir(const char* data_dir);
int fm_load_all(void);
int fm_save_stations(void);
int fm_save_trains(void);
int fm_save_seats(void);
int fm_save_passengers(void);
int fm_save_reservations(void);
int fm_save_waiting_list(void);
int fm_save_cancellations(void);
int fm_save_activity(void);
int fm_save_all(void);

/* Seed & Reset */
void fm_seed_initial_data(void);
void fm_seed_demo_bookings(void);
void fm_reset_demo_data(void);

/* Activity logger */
void fm_log_activity(const char* eventType, int trainNumber, int pnr, const char* status, const char* description);

/* Helper: current timestamp */
void fm_get_timestamp(char* buf, int size);

#endif /* RAAHI_FILE_MANAGER_H */
