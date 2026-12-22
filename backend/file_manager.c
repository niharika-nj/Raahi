#include "file_manager.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

#ifdef _WIN32
#include <direct.h>
#define MKDIR(d) _mkdir(d)
#else
#include <sys/stat.h>
#define MKDIR(d) mkdir(d, 0755)
#endif

Station g_stations[MAX_STATIONS];
int g_station_count = 0;

Train g_trains[MAX_TRAINS];
int g_train_count = 0;

Seat g_seats[MAX_TRAINS * MAX_SEATS_PER_TRAIN];
int g_seat_count = 0;

Passenger g_passengers[MAX_PASSENGERS];
int g_passenger_count = 0;

Reservation g_reservations[MAX_RESERVATIONS];
int g_reservation_count = 0;

WaitingNode g_waiting_list[MAX_WAITING_LIST];
int g_waiting_count = 0;

Cancellation g_cancellations[MAX_CANCELLATIONS];
int g_cancellation_count = 0;

ActivityEvent g_activity[MAX_ACTIVITY];
int g_activity_count = 0;

static char g_data_dir[256] = "../data";

void fm_init_data_dir(const char* data_dir) {
    if (data_dir && data_dir[0]) {
        snprintf(g_data_dir, sizeof(g_data_dir), "%s", data_dir);
    }
    MKDIR(g_data_dir);
}

void fm_get_timestamp(char* buf, int size) {
    time_t now = time(NULL);
    struct tm* t = localtime(&now);
    if (t) {
        strftime(buf, size, "%Y-%m-%d %H:%M:%S", t);
    } else {
        snprintf(buf, size, "2026-12-23 00:00:00");
    }
}

static void build_path(char* out, size_t sz, const char* filename) {
    snprintf(out, sz, "%s/%s", g_data_dir, filename);
}

static int save_array(const char* filename, const void* data, size_t elem_size, int count) {
    char path[320];
    build_path(path, sizeof(path), filename);
    FILE* fp = fopen(path, "wb");
    if (!fp) return 0;
    fwrite(&count, sizeof(int), 1, fp);
    if (count > 0) {
        fwrite(data, elem_size, (size_t)count, fp);
    }
    fclose(fp);
    return 1;
}

static int load_array(const char* filename, void* data, size_t elem_size, int max_count, int* out_count) {
    char path[320];
    build_path(path, sizeof(path), filename);
    FILE* fp = fopen(path, "rb");
    if (!fp) return 0;
    int count = 0;
    if (fread(&count, sizeof(int), 1, fp) != 1) {
        fclose(fp);
        return 0;
    }
    if (count < 0) count = 0;
    if (count > max_count) count = max_count;
    if (count > 0) {
        size_t read_n = fread(data, elem_size, (size_t)count, fp);
        count = (int)read_n;
    }
    *out_count = count;
    fclose(fp);
    return 1;
}

int fm_save_stations(void) { return save_array("stations.dat", g_stations, sizeof(Station), g_station_count); }
int fm_save_trains(void) { return save_array("trains.dat", g_trains, sizeof(Train), g_train_count); }
int fm_save_seats(void) { return save_array("seats.dat", g_seats, sizeof(Seat), g_seat_count); }
int fm_save_passengers(void) { return save_array("passengers.dat", g_passengers, sizeof(Passenger), g_passenger_count); }
int fm_save_reservations(void) { return save_array("reservations.dat", g_reservations, sizeof(Reservation), g_reservation_count); }
int fm_save_waiting_list(void) { return save_array("waiting_list.dat", g_waiting_list, sizeof(WaitingNode), g_waiting_count); }
int fm_save_cancellations(void) { return save_array("cancellations.dat", g_cancellations, sizeof(Cancellation), g_cancellation_count); }
int fm_save_activity(void) { return save_array("activity.dat", g_activity, sizeof(ActivityEvent), g_activity_count); }

int fm_save_all(void) {
    int ok = 1;
    ok &= fm_save_stations();
    ok &= fm_save_trains();
    ok &= fm_save_seats();
    ok &= fm_save_passengers();
    ok &= fm_save_reservations();
    ok &= fm_save_waiting_list();
    ok &= fm_save_cancellations();
    ok &= fm_save_activity();
    return ok;
}

void fm_log_activity(const char* eventType, int trainNumber, int pnr, const char* status, const char* description) {
    if (g_activity_count >= MAX_ACTIVITY) {
        /* Shift left to keep latest events */
        memmove(&g_activity[0], &g_activity[1], sizeof(ActivityEvent) * (MAX_ACTIVITY - 1));
        g_activity_count = MAX_ACTIVITY - 1;
    }
    ActivityEvent* ev = &g_activity[g_activity_count];
    memset(ev, 0, sizeof(ActivityEvent));
    ev->id = (g_activity_count > 0) ? (g_activity[g_activity_count - 1].id + 1) : 1;
    fm_get_timestamp(ev->timestamp, sizeof(ev->timestamp));
    snprintf(ev->eventType, sizeof(ev->eventType), "%s", eventType ? eventType : "INFO");
    ev->trainNumber = trainNumber;
    ev->pnr = pnr;
    snprintf(ev->status, sizeof(ev->status), "%s", status ? status : "INFO");
    snprintf(ev->description, sizeof(ev->description), "%s", description ? description : "");
    g_activity_count++;
    fm_save_activity();
}

static void add_seed_station(const char* code, const char* name, const char* state, double x, double y) {
    if (g_station_count >= MAX_STATIONS) return;
    Station* s = &g_stations[g_station_count++];
    memset(s, 0, sizeof(Station));
    s->id = g_station_count;
    snprintf(s->code, sizeof(s->code), "%s", code);
    snprintf(s->name, sizeof(s->name), "%s", name);
    snprintf(s->state, sizeof(s->state), "%s", state);
    s->mapX = x;
    s->mapY = y;
    s->active = 1;
}

static void add_stop(Train* t, const char* code, const char* name, const char* arr, const char* dep, int halt, int dist, int day) {
    if (t->stopCount >= MAX_STOPS) return;
    RouteStop* rs = &t->stops[t->stopCount++];
    snprintf(rs->stationCode, sizeof(rs->stationCode), "%s", code);
    snprintf(rs->stationName, sizeof(rs->stationName), "%s", name);
    snprintf(rs->arrivalTime, sizeof(rs->arrivalTime), "%s", arr);
    snprintf(rs->departureTime, sizeof(rs->departureTime), "%s", dep);
    rs->haltMinutes = halt;
    rs->distanceKm = dist;
    rs->dayNumber = day;
}

static void set_class(Train* t, int idx, const char* code, const char* label, int seats, int fare) {
    if (idx < 0 || idx >= MAX_CLASSES) return;
    t->classes[idx].enabled = 1;
    snprintf(t->classes[idx].code, sizeof(t->classes[idx].code), "%s", code);
    snprintf(t->classes[idx].label, sizeof(t->classes[idx].label), "%s", label);
    t->classes[idx].totalSeats = seats;
    t->classes[idx].baseFare = fare;
}

static void generate_seats_for_train(const Train* t) {
    const char* berths_sleeper[8] = {"LB", "MB", "UB", "LB", "MB", "UB", "SL", "SU"};
    const char* berths_2a[6] = {"LB", "UB", "LB", "UB", "SL", "SU"};
    const char* berths_1a[2] = {"LB", "UB"};
    const char* berths_cc[5] = {"WS", "MS", "AS", "AS", "WS"};

    for (int c = 0; c < MAX_CLASSES; c++) {
        if (!t->classes[c].enabled) continue;
        const char* code = t->classes[c].code;
        int total = t->classes[c].totalSeats;
        char coachPrefix = 'S';
        if (strcmp(code, "3A") == 0) coachPrefix = 'B';
        else if (strcmp(code, "2A") == 0) coachPrefix = 'A';
        else if (strcmp(code, "1A") == 0) coachPrefix = 'H';
        else if (strcmp(code, "CC") == 0) coachPrefix = 'C';

        for (int s = 1; s <= total; s++) {
            if (g_seat_count >= MAX_TRAINS * MAX_SEATS_PER_TRAIN) return;
            Seat* seat = &g_seats[g_seat_count++];
            memset(seat, 0, sizeof(Seat));
            seat->trainNumber = t->trainNumber;
            snprintf(seat->classCode, sizeof(seat->classCode), "%s", code);
            int coachNum = (((s - 1) / 12) % 99) + 1;
            snprintf(seat->coach, sizeof(seat->coach), "%c%d", coachPrefix, coachNum);
            seat->seatNumber = s;
            if (strcmp(code, "CC") == 0) {
                snprintf(seat->berthType, sizeof(seat->berthType), "%s", berths_cc[(s - 1) % 5]);
            } else if (strcmp(code, "1A") == 0) {
                snprintf(seat->berthType, sizeof(seat->berthType), "%s", berths_1a[(s - 1) % 2]);
            } else if (strcmp(code, "2A") == 0) {
                snprintf(seat->berthType, sizeof(seat->berthType), "%s", berths_2a[(s - 1) % 6]);
            } else {
                snprintf(seat->berthType, sizeof(seat->berthType), "%s", berths_sleeper[(s - 1) % 8]);
            }
            seat->isBooked = 0;
            seat->pnr = 0;
        }
    }
}

void fm_seed_initial_data(void) {
    g_station_count = 0;
    g_train_count = 0;
    g_seat_count = 0;
    g_passenger_count = 0;
    g_reservation_count = 0;
    g_waiting_count = 0;
    g_cancellation_count = 0;
    g_activity_count = 0;

    /* 18 Authentic Indian Railways Stations with SVG network coordinates (1000x620) */
    add_seed_station("NDLS", "New Delhi", "Delhi", 385, 145);
    add_seed_station("AGC", "Agra Cantt", "Uttar Pradesh", 415, 195);
    add_seed_station("JP", "Jaipur Jn", "Rajasthan", 315, 195);
    add_seed_station("KOTA", "Kota Jn", "Rajasthan", 345, 255);
    add_seed_station("BPL", "Bhopal Jn", "Madhya Pradesh", 425, 295);
    add_seed_station("CNB", "Kanpur Central", "Uttar Pradesh", 505, 195);
    add_seed_station("PRYJ", "Prayagraj Jn", "Uttar Pradesh", 565, 225);
    add_seed_station("PNBE", "Patna Jn", "Bihar", 665, 220);
    add_seed_station("HWH", "Howrah Jn", "West Bengal", 775, 295);
    add_seed_station("ADI", "Ahmedabad Jn", "Gujarat", 220, 295);
    add_seed_station("BRC", "Vadodara Jn", "Gujarat", 245, 335);
    add_seed_station("MMCT", "Mumbai Central", "Maharashtra", 240, 405);
    add_seed_station("CSMT", "Mumbai CSMT", "Maharashtra", 252, 418);
    add_seed_station("PUNE", "Pune Jn", "Maharashtra", 295, 445);
    add_seed_station("NGP", "Nagpur Jn", "Maharashtra", 475, 355);
    add_seed_station("SC", "Secunderabad Jn", "Telangana", 455, 445);
    add_seed_station("SBC", "KSR Bengaluru", "Karnataka", 375, 555);
    add_seed_station("MAS", "MGR Chennai Central", "Tamil Nadu", 470, 545);
    add_seed_station("BSB", "Varanasi Jn", "Uttar Pradesh", 545, 230);
    add_seed_station("NZM", "Hazrat Nizamuddin", "Delhi", 378, 175);

    /* Train 1: 12951 Mumbai Rajdhani Express */
    {
        Train* t = &g_trains[g_train_count++];
        memset(t, 0, sizeof(Train));
        t->id = g_train_count;
        t->trainNumber = 12951;
        snprintf(t->trainName, sizeof(t->trainName), "Mumbai Central - New Delhi Rajdhani Express");
        snprintf(t->trainType, sizeof(t->trainType), "Rajdhani");
        snprintf(t->sourceCode, sizeof(t->sourceCode), "MMCT");
        snprintf(t->sourceName, sizeof(t->sourceName), "Mumbai Central");
        snprintf(t->destCode, sizeof(t->destCode), "NDLS");
        snprintf(t->destName, sizeof(t->destName), "New Delhi");
        snprintf(t->departureTime, sizeof(t->departureTime), "17:00");
        snprintf(t->arrivalTime, sizeof(t->arrivalTime), "08:32");
        snprintf(t->duration, sizeof(t->duration), "15h 32m");
        t->distanceKm = 1386;
        snprintf(t->runningDays, sizeof(t->runningDays), "Daily");
        add_stop(t, "MMCT", "Mumbai Central", "--", "17:00", 0, 0, 1);
        add_stop(t, "BRC", "Vadodara Jn", "21:06", "21:16", 10, 393, 1);
        add_stop(t, "KOTA", "Kota Jn", "03:15", "03:25", 10, 920, 2);
        add_stop(t, "NDLS", "New Delhi", "08:32", "--", 0, 1386, 2);
        set_class(t, CLASS_3A, "3A", "AC 3 Tier", 12, 2085);
        set_class(t, CLASS_2A, "2A", "AC 2 Tier", 8, 2945);
        set_class(t, CLASS_1A, "1A", "AC First Class", 4, 4950);
        snprintf(t->sourceUrl, sizeof(t->sourceUrl), "https://enquiry.indianrail.gov.in/");
        snprintf(t->lastVerified, sizeof(t->lastVerified), "2026-12-20");
        t->isDemoData = 0;
        t->active = 1;
        generate_seats_for_train(t);
    }

    /* Train 2: 12002 New Delhi - Rani Kamalapati Shatabdi Express */
    {
        Train* t = &g_trains[g_train_count++];
        memset(t, 0, sizeof(Train));
        t->id = g_train_count;
        t->trainNumber = 12002;
        snprintf(t->trainName, sizeof(t->trainName), "New Delhi - Bhopal Shatabdi Express");
        snprintf(t->trainType, sizeof(t->trainType), "Shatabdi");
        snprintf(t->sourceCode, sizeof(t->sourceCode), "NDLS");
        snprintf(t->sourceName, sizeof(t->sourceName), "New Delhi");
        snprintf(t->destCode, sizeof(t->destCode), "BPL");
        snprintf(t->destName, sizeof(t->destName), "Bhopal Jn");
        snprintf(t->departureTime, sizeof(t->departureTime), "06:00");
        snprintf(t->arrivalTime, sizeof(t->arrivalTime), "14:25");
        snprintf(t->duration, sizeof(t->duration), "08h 25m");
        t->distanceKm = 701;
        snprintf(t->runningDays, sizeof(t->runningDays), "Daily");
        add_stop(t, "NDLS", "New Delhi", "--", "06:00", 0, 0, 1);
        add_stop(t, "AGC", "Agra Cantt", "07:50", "07:55", 5, 195, 1);
        add_stop(t, "BPL", "Bhopal Jn", "14:25", "--", 0, 701, 1);
        set_class(t, CLASS_CC, "CC", "AC Chair Car", 12, 1340);
        set_class(t, CLASS_1A, "1A", "Executive Class", 4, 2490);
        snprintf(t->sourceUrl, sizeof(t->sourceUrl), "https://enquiry.indianrail.gov.in/");
        snprintf(t->lastVerified, sizeof(t->lastVerified), "2026-12-20");
        t->isDemoData = 0;
        t->active = 1;
        generate_seats_for_train(t);
    }

    /* Train 3: 12301 Howrah - New Delhi Rajdhani Express */
    {
        Train* t = &g_trains[g_train_count++];
        memset(t, 0, sizeof(Train));
        t->id = g_train_count;
        t->trainNumber = 12301;
        snprintf(t->trainName, sizeof(t->trainName), "Howrah - New Delhi Rajdhani Express");
        snprintf(t->trainType, sizeof(t->trainType), "Rajdhani");
        snprintf(t->sourceCode, sizeof(t->sourceCode), "HWH");
        snprintf(t->sourceName, sizeof(t->sourceName), "Howrah Jn");
        snprintf(t->destCode, sizeof(t->destCode), "NDLS");
        snprintf(t->destName, sizeof(t->destName), "New Delhi");
        snprintf(t->departureTime, sizeof(t->departureTime), "16:50");
        snprintf(t->arrivalTime, sizeof(t->arrivalTime), "10:05");
        snprintf(t->duration, sizeof(t->duration), "17h 15m");
        t->distanceKm = 1447;
        snprintf(t->runningDays, sizeof(t->runningDays), "Mon,Tue,Wed,Thu,Sat,Sun");
        add_stop(t, "HWH", "Howrah Jn", "--", "16:50", 0, 0, 1);
        add_stop(t, "PNBE", "Patna Jn", "23:45", "23:55", 10, 532, 1);
        add_stop(t, "PRYJ", "Prayagraj Jn", "04:43", "04:45", 2, 813, 2);
        add_stop(t, "CNB", "Kanpur Central", "06:35", "06:40", 5, 1007, 2);
        add_stop(t, "NDLS", "New Delhi", "10:05", "--", 0, 1447, 2);
        set_class(t, CLASS_3A, "3A", "AC 3 Tier", 12, 2245);
        set_class(t, CLASS_2A, "2A", "AC 2 Tier", 8, 3150);
        set_class(t, CLASS_1A, "1A", "AC First Class", 4, 5240);
        snprintf(t->sourceUrl, sizeof(t->sourceUrl), "https://enquiry.indianrail.gov.in/");
        snprintf(t->lastVerified, sizeof(t->lastVerified), "2026-12-20");
        t->isDemoData = 0;
        t->active = 1;
        generate_seats_for_train(t);
    }

    /* Train 4: 12627 Karnataka Express */
    {
        Train* t = &g_trains[g_train_count++];
        memset(t, 0, sizeof(Train));
        t->id = g_train_count;
        t->trainNumber = 12627;
        snprintf(t->trainName, sizeof(t->trainName), "Karnataka Superfast Express");
        snprintf(t->trainType, sizeof(t->trainType), "Superfast");
        snprintf(t->sourceCode, sizeof(t->sourceCode), "SBC");
        snprintf(t->sourceName, sizeof(t->sourceName), "KSR Bengaluru");
        snprintf(t->destCode, sizeof(t->destCode), "NDLS");
        snprintf(t->destName, sizeof(t->destName), "New Delhi");
        snprintf(t->departureTime, sizeof(t->departureTime), "19:20");
        snprintf(t->arrivalTime, sizeof(t->arrivalTime), "09:00");
        snprintf(t->duration, sizeof(t->duration), "37h 40m");
        t->distanceKm = 2406;
        snprintf(t->runningDays, sizeof(t->runningDays), "Daily");
        add_stop(t, "SBC", "KSR Bengaluru", "--", "19:20", 0, 0, 1);
        add_stop(t, "PUNE", "Pune Jn", "14:15", "14:25", 10, 1020, 2);
        add_stop(t, "NGP", "Nagpur Jn", "01:05", "01:15", 10, 1525, 3);
        add_stop(t, "BPL", "Bhopal Jn", "05:30", "05:35", 5, 1705, 3);
        add_stop(t, "AGC", "Agra Cantt", "06:40", "06:45", 5, 2211, 3);
        add_stop(t, "NDLS", "New Delhi", "09:00", "--", 0, 2406, 3);
        set_class(t, CLASS_SL, "SL", "Sleeper Class", 16, 895);
        set_class(t, CLASS_3A, "3A", "AC 3 Tier", 12, 2320);
        set_class(t, CLASS_2A, "2A", "AC 2 Tier", 8, 3360);
        snprintf(t->sourceUrl, sizeof(t->sourceUrl), "https://enquiry.indianrail.gov.in/");
        snprintf(t->lastVerified, sizeof(t->lastVerified), "2026-12-20");
        t->isDemoData = 0;
        t->active = 1;
        generate_seats_for_train(t);
    }

    /* Train 5: 12621 Tamil Nadu Express */
    {
        Train* t = &g_trains[g_train_count++];
        memset(t, 0, sizeof(Train));
        t->id = g_train_count;
        t->trainNumber = 12621;
        snprintf(t->trainName, sizeof(t->trainName), "Tamil Nadu Superfast Express");
        snprintf(t->trainType, sizeof(t->trainType), "Superfast");
        snprintf(t->sourceCode, sizeof(t->sourceCode), "MAS");
        snprintf(t->sourceName, sizeof(t->sourceName), "MGR Chennai Central");
        snprintf(t->destCode, sizeof(t->destCode), "NDLS");
        snprintf(t->destName, sizeof(t->destName), "New Delhi");
        snprintf(t->departureTime, sizeof(t->departureTime), "22:00");
        snprintf(t->arrivalTime, sizeof(t->arrivalTime), "06:30");
        snprintf(t->duration, sizeof(t->duration), "32h 30m");
        t->distanceKm = 2182;
        snprintf(t->runningDays, sizeof(t->runningDays), "Daily");
        add_stop(t, "MAS", "MGR Chennai Central", "--", "22:00", 0, 0, 1);
        add_stop(t, "NGP", "Nagpur Jn", "14:05", "14:15", 10, 1094, 2);
        add_stop(t, "BPL", "Bhopal Jn", "19:50", "19:55", 5, 1481, 2);
        add_stop(t, "AGC", "Agra Cantt", "03:45", "03:50", 5, 1987, 3);
        add_stop(t, "NDLS", "New Delhi", "06:30", "--", 0, 2182, 3);
        set_class(t, CLASS_SL, "SL", "Sleeper Class", 16, 840);
        set_class(t, CLASS_3A, "3A", "AC 3 Tier", 12, 2190);
        set_class(t, CLASS_2A, "2A", "AC 2 Tier", 8, 3165);
        set_class(t, CLASS_1A, "1A", "AC First Class", 4, 5350);
        snprintf(t->sourceUrl, sizeof(t->sourceUrl), "https://enquiry.indianrail.gov.in/");
        snprintf(t->lastVerified, sizeof(t->lastVerified), "2026-12-20");
        t->isDemoData = 0;
        t->active = 1;
        generate_seats_for_train(t);
    }

    /* Train 6: 12859 Gitanjali Express */
    {
        Train* t = &g_trains[g_train_count++];
        memset(t, 0, sizeof(Train));
        t->id = g_train_count;
        t->trainNumber = 12859;
        snprintf(t->trainName, sizeof(t->trainName), "Gitanjali Superfast Express");
        snprintf(t->trainType, sizeof(t->trainType), "Superfast");
        snprintf(t->sourceCode, sizeof(t->sourceCode), "CSMT");
        snprintf(t->sourceName, sizeof(t->sourceName), "Mumbai CSMT");
        snprintf(t->destCode, sizeof(t->destCode), "HWH");
        snprintf(t->destName, sizeof(t->destName), "Howrah Jn");
        snprintf(t->departureTime, sizeof(t->departureTime), "06:00");
        snprintf(t->arrivalTime, sizeof(t->arrivalTime), "12:55");
        snprintf(t->duration, sizeof(t->duration), "30h 55m");
        t->distanceKm = 1968;
        snprintf(t->runningDays, sizeof(t->runningDays), "Daily");
        add_stop(t, "CSMT", "Mumbai CSMT", "--", "06:00", 0, 0, 1);
        add_stop(t, "PUNE", "Pune Jn", "09:20", "09:25", 5, 192, 1);
        add_stop(t, "NGP", "Nagpur Jn", "19:00", "19:10", 10, 837, 1);
        add_stop(t, "HWH", "Howrah Jn", "12:55", "--", 0, 1968, 2);
        set_class(t, CLASS_SL, "SL", "Sleeper Class", 16, 785);
        set_class(t, CLASS_3A, "3A", "AC 3 Tier", 12, 2040);
        set_class(t, CLASS_2A, "2A", "AC 2 Tier", 8, 2945);
        snprintf(t->sourceUrl, sizeof(t->sourceUrl), "https://enquiry.indianrail.gov.in/");
        snprintf(t->lastVerified, sizeof(t->lastVerified), "2026-12-20");
        t->isDemoData = 0;
        t->active = 1;
        generate_seats_for_train(t);
    }

    /* Train 7: 22691 Bengaluru Rajdhani Express */
    {
        Train* t = &g_trains[g_train_count++];
        memset(t, 0, sizeof(Train));
        t->id = g_train_count;
        t->trainNumber = 22691;
        snprintf(t->trainName, sizeof(t->trainName), "KSR Bengaluru - Hazrat Nizamuddin Rajdhani");
        snprintf(t->trainType, sizeof(t->trainType), "Rajdhani");
        snprintf(t->sourceCode, sizeof(t->sourceCode), "SBC");
        snprintf(t->sourceName, sizeof(t->sourceName), "KSR Bengaluru");
        snprintf(t->destCode, sizeof(t->destCode), "NDLS");
        snprintf(t->destName, sizeof(t->destName), "New Delhi");
        snprintf(t->departureTime, sizeof(t->departureTime), "20:00");
        snprintf(t->arrivalTime, sizeof(t->arrivalTime), "05:30");
        snprintf(t->duration, sizeof(t->duration), "33h 30m");
        t->distanceKm = 2365;
        snprintf(t->runningDays, sizeof(t->runningDays), "Daily");
        add_stop(t, "SBC", "KSR Bengaluru", "--", "20:00", 0, 0, 1);
        add_stop(t, "SC", "Secunderabad Jn", "07:20", "07:30", 10, 680, 2);
        add_stop(t, "NGP", "Nagpur Jn", "16:20", "16:25", 5, 1265, 2);
        add_stop(t, "BPL", "Bhopal Jn", "21:45", "21:55", 10, 1654, 2);
        add_stop(t, "NDLS", "New Delhi", "05:30", "--", 0, 2365, 3);
        set_class(t, CLASS_3A, "3A", "AC 3 Tier", 12, 2890);
        set_class(t, CLASS_2A, "2A", "AC 2 Tier", 8, 4050);
        set_class(t, CLASS_1A, "1A", "AC First Class", 4, 6750);
        snprintf(t->sourceUrl, sizeof(t->sourceUrl), "https://enquiry.indianrail.gov.in/");
        snprintf(t->lastVerified, sizeof(t->lastVerified), "2026-12-20");
        t->isDemoData = 0;
        t->active = 1;
        generate_seats_for_train(t);
    }

    /* Train 8: 12957 Swarna Jayanti Rajdhani Express (ADI -> NDLS) */
    {
        Train* t = &g_trains[g_train_count++];
        memset(t, 0, sizeof(Train));
        t->id = g_train_count;
        t->trainNumber = 12957;
        snprintf(t->trainName, sizeof(t->trainName), "Swarna Jayanti Rajdhani Express");
        snprintf(t->trainType, sizeof(t->trainType), "Rajdhani");
        snprintf(t->sourceCode, sizeof(t->sourceCode), "ADI");
        snprintf(t->sourceName, sizeof(t->sourceName), "Ahmedabad Jn");
        snprintf(t->destCode, sizeof(t->destCode), "NDLS");
        snprintf(t->destName, sizeof(t->destName), "New Delhi");
        snprintf(t->departureTime, sizeof(t->departureTime), "19:05");
        snprintf(t->arrivalTime, sizeof(t->arrivalTime), "07:30");
        snprintf(t->duration, sizeof(t->duration), "12h 25m");
        t->distanceKm = 934;
        snprintf(t->runningDays, sizeof(t->runningDays), "Daily");
        add_stop(t, "ADI", "Ahmedabad Jn", "--", "19:05", 0, 0, 1);
        add_stop(t, "JP", "Jaipur Jn", "02:45", "02:55", 10, 625, 2);
        add_stop(t, "NDLS", "New Delhi", "07:30", "--", 0, 934, 2);
        set_class(t, CLASS_3A, "3A", "AC 3 Tier", 12, 1890);
        set_class(t, CLASS_2A, "2A", "AC 2 Tier", 8, 2650);
        set_class(t, CLASS_1A, "1A", "AC First Class", 4, 4410);
        snprintf(t->sourceUrl, sizeof(t->sourceUrl), "https://enquiry.indianrail.gov.in/");
        snprintf(t->lastVerified, sizeof(t->lastVerified), "2026-12-20");
        t->isDemoData = 0;
        t->active = 1;
        generate_seats_for_train(t);
    }

    /* Train 9: 22436 New Delhi - Varanasi Vande Bharat Express */
    {
        Train* t = &g_trains[g_train_count++];
        memset(t, 0, sizeof(Train));
        t->id = g_train_count;
        t->trainNumber = 22436;
        snprintf(t->trainName, sizeof(t->trainName), "New Delhi - Varanasi Vande Bharat Express");
        snprintf(t->trainType, sizeof(t->trainType), "Vande Bharat");
        snprintf(t->sourceCode, sizeof(t->sourceCode), "NDLS");
        snprintf(t->sourceName, sizeof(t->sourceName), "New Delhi");
        snprintf(t->destCode, sizeof(t->destCode), "BSB");
        snprintf(t->destName, sizeof(t->destName), "Varanasi Jn");
        snprintf(t->departureTime, sizeof(t->departureTime), "06:00");
        snprintf(t->arrivalTime, sizeof(t->arrivalTime), "14:00");
        snprintf(t->duration, sizeof(t->duration), "08h 00m");
        t->distanceKm = 771;
        snprintf(t->runningDays, sizeof(t->runningDays), "Mon,Tue,Wed,Fri,Sat,Sun");
        add_stop(t, "NDLS", "New Delhi", "--", "06:00", 0, 0, 1);
        add_stop(t, "CNB", "Kanpur Central", "10:08", "10:10", 2, 441, 1);
        add_stop(t, "PRYJ", "Prayagraj Jn", "12:08", "12:10", 2, 636, 1);
        add_stop(t, "BSB", "Varanasi Jn", "14:00", "--", 0, 771, 1);
        set_class(t, CLASS_CC, "CC", "AC Chair Car", 16, 1805);
        set_class(t, CLASS_1A, "1A", "Executive Class", 4, 3355);
        snprintf(t->sourceUrl, sizeof(t->sourceUrl), "https://enquiry.indianrail.gov.in/");
        snprintf(t->lastVerified, sizeof(t->lastVerified), "2026-12-23");
        t->isDemoData = 0;
        t->active = 1;
        generate_seats_for_train(t);
    }

    /* Train 10: 12050 Gatimaan Express */
    {
        Train* t = &g_trains[g_train_count++];
        memset(t, 0, sizeof(Train));
        t->id = g_train_count;
        t->trainNumber = 12050;
        snprintf(t->trainName, sizeof(t->trainName), "Gatimaan Express");
        snprintf(t->trainType, sizeof(t->trainType), "Shatabdi");
        snprintf(t->sourceCode, sizeof(t->sourceCode), "NZM");
        snprintf(t->sourceName, sizeof(t->sourceName), "Hazrat Nizamuddin");
        snprintf(t->destCode, sizeof(t->destCode), "AGC");
        snprintf(t->destName, sizeof(t->destName), "Agra Cantt");
        snprintf(t->departureTime, sizeof(t->departureTime), "08:10");
        snprintf(t->arrivalTime, sizeof(t->arrivalTime), "09:50");
        snprintf(t->duration, sizeof(t->duration), "01h 40m");
        t->distanceKm = 187;
        snprintf(t->runningDays, sizeof(t->runningDays), "Mon,Tue,Wed,Thu,Sat,Sun");
        add_stop(t, "NZM", "Hazrat Nizamuddin", "--", "08:10", 0, 0, 1);
        add_stop(t, "AGC", "Agra Cantt", "09:50", "--", 0, 187, 1);
        set_class(t, CLASS_CC, "CC", "AC Chair Car", 16, 755);
        set_class(t, CLASS_1A, "1A", "Executive Chair Car", 4, 1485);
        snprintf(t->sourceUrl, sizeof(t->sourceUrl), "https://enquiry.indianrail.gov.in/");
        snprintf(t->lastVerified, sizeof(t->lastVerified), "2026-12-23");
        t->isDemoData = 0;
        t->active = 1;
        generate_seats_for_train(t);
    }

    fm_log_activity("TRAIN_UPDATE", 0, 0, "INFO", "System initialized with verified reference schedules (no demo bookings).");
    fm_save_all();
}

void fm_seed_demo_bookings(void) {
    fm_seed_initial_data();
    /* Seed 6 sample simulated reservations on 12951 (1A has 4 seats) so 1A is full and WL is active! */
    const char* sample_names[6] = {
        "Aarav Sharma", "Priya Nair", "Rohan Kulkarni", "Ananya Iyer",
        "Vikramaditya Rao", "Meera Deshmukh"
    };
    int sample_ages[6] = {29, 26, 34, 24, 41, 31};
    const char* sample_genders[6] = {"Male", "Female", "Male", "Female", "Male", "Female"};

    for (int i = 0; i < 6; i++) {
        Passenger* p = &g_passengers[g_passenger_count++];
        memset(p, 0, sizeof(Passenger));
        p->passengerId = 1001 + i;
        snprintf(p->name, sizeof(p->name), "%s", sample_names[i]);
        p->age = sample_ages[i];
        snprintf(p->gender, sizeof(p->gender), "%s", sample_genders[i]);
        snprintf(p->berthPref, sizeof(p->berthPref), "%s", (i % 2 == 0) ? "LB" : "UB");
        snprintf(p->contact, sizeof(p->contact), "+91 98765 0010%d", i);
        p->active = 1;

        Reservation* r = &g_reservations[g_reservation_count++];
        memset(r, 0, sizeof(Reservation));
        r->pnr = 45218010 + i;
        r->bookingId = 7001 + i;
        r->trainNumber = 12951;
        snprintf(r->trainName, sizeof(r->trainName), "Mumbai Central - New Delhi Rajdhani Express");
        snprintf(r->sourceCode, sizeof(r->sourceCode), "MMCT");
        snprintf(r->destCode, sizeof(r->destCode), "NDLS");
        snprintf(r->journeyDate, sizeof(r->journeyDate), "2026-12-28");
        snprintf(r->classCode, sizeof(r->classCode), "1A");
        r->passengerId = p->passengerId;
        snprintf(r->passengerName, sizeof(r->passengerName), "%s", p->name);
        r->passengerAge = p->age;
        snprintf(r->passengerGender, sizeof(r->passengerGender), "%s", p->gender);
        snprintf(r->berthPref, sizeof(r->berthPref), "%s", p->berthPref);
        r->fare = 4950;
        fm_get_timestamp(r->bookedAt, sizeof(r->bookedAt));
        memcpy(r->updatedAt, r->bookedAt, sizeof(r->updatedAt));
        r->active = 1;

        if (i < 4) {
            /* Allocate the 4 1A seats on 12951 */
            snprintf(r->status, sizeof(r->status), "CNF");
            snprintf(r->wlCategory, sizeof(r->wlCategory), "NONE");
            snprintf(r->coach, sizeof(r->coach), "H1");
            r->seatNumber = i + 1;
            snprintf(r->berthAllocated, sizeof(r->berthAllocated), "%s", (i % 2 == 0) ? "LB" : "UB");
            /* Mark in g_seats */
            for (int s = 0; s < g_seat_count; s++) {
                if (g_seats[s].trainNumber == 12951 &&
                    strcmp(g_seats[s].classCode, "1A") == 0 &&
                    g_seats[s].seatNumber == (i + 1)) {
                    g_seats[s].isBooked = 1;
                    g_seats[s].pnr = r->pnr;
                    snprintf(g_seats[s].passengerName, sizeof(g_seats[s].passengerName), "%s", r->passengerName);
                    snprintf(g_seats[s].journeyDate, sizeof(g_seats[s].journeyDate), "%s", r->journeyDate);
                    break;
                }
            }
        } else {
            /* Enqueue into FIFO Waiting List for 12951 1A */
            int wlPos = (i - 4) + 1;
            snprintf(r->status, sizeof(r->status), "WL");
            snprintf(r->wlCategory, sizeof(r->wlCategory), "GNWL");
            snprintf(r->coach, sizeof(r->coach), "WL");
            r->seatNumber = 0;
            snprintf(r->berthAllocated, sizeof(r->berthAllocated), "WL %d", wlPos);
            r->initialWlPos = wlPos;
            r->currentWlPos = wlPos;

            WaitingNode* wn = &g_waiting_list[g_waiting_count++];
            memset(wn, 0, sizeof(WaitingNode));
            wn->pnr = r->pnr;
            wn->trainNumber = 12951;
            snprintf(wn->classCode, sizeof(wn->classCode), "1A");
            snprintf(wn->journeyDate, sizeof(wn->journeyDate), "2026-12-28");
            wn->passengerId = p->passengerId;
            snprintf(wn->passengerName, sizeof(wn->passengerName), "%s", p->name);
            snprintf(wn->wlCategory, sizeof(wn->wlCategory), "GNWL");
            wn->initialPosition = wlPos;
            wn->currentPosition = wlPos;
            snprintf(wn->enqueuedAt, sizeof(wn->enqueuedAt), "%s", r->bookedAt);
            wn->active = 1;
        }
    }

    fm_log_activity("BOOKING", 12951, 45218010, "CNF", "Simulated initial reservation CNF H1/1 for Aarav Sharma");
    fm_log_activity("BOOKING", 12951, 45218014, "WL", "Simulated passenger Vikramaditya Rao added to GNWL #1 (1A full)");
    fm_log_activity("BOOKING", 12951, 45218015, "WL", "Simulated passenger Meera Deshmukh added to GNWL #2 (1A full)");

    fm_save_all();
}

int fm_load_all(void) {
    int ok_trains = load_array("trains.dat", g_trains, sizeof(Train), MAX_TRAINS, &g_train_count);
    int ok_stations = load_array("stations.dat", g_stations, sizeof(Station), MAX_STATIONS, &g_station_count);
    if (!ok_trains || !ok_stations || g_train_count == 0) {
        fm_seed_initial_data();
        return 1;
    }
    load_array("seats.dat", g_seats, sizeof(Seat), MAX_TRAINS * MAX_SEATS_PER_TRAIN, &g_seat_count);
    load_array("passengers.dat", g_passengers, sizeof(Passenger), MAX_PASSENGERS, &g_passenger_count);
    load_array("reservations.dat", g_reservations, sizeof(Reservation), MAX_RESERVATIONS, &g_reservation_count);
    load_array("waiting_list.dat", g_waiting_list, sizeof(WaitingNode), MAX_WAITING_LIST, &g_waiting_count);
    load_array("cancellations.dat", g_cancellations, sizeof(Cancellation), MAX_CANCELLATIONS, &g_cancellation_count);
    load_array("activity.dat", g_activity, sizeof(ActivityEvent), MAX_ACTIVITY, &g_activity_count);
    return 1;
}

void fm_reset_demo_data(void) {
    fm_seed_initial_data();
    fm_log_activity("TRAIN_UPDATE", 0, 0, "INFO", "Demonstration dataset reset to initial verified reference state.");
}
