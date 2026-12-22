#include "passenger.h"
#include <stdlib.h>
#include <string.h>

void passenger_list_init(PassengerList *list) {
    list->head = NULL;
    list->tail = NULL;
    list->count = 0;
}

void passenger_list_clear(PassengerList *list) {
    PassengerNode *cur = list->head;
    while (cur) {
        PassengerNode *next = cur->next;
        free(cur);
        cur = next;
    }
    list->head = NULL;
    list->tail = NULL;
    list->count = 0;
}

Passenger *passenger_list_append(PassengerList *list, const Passenger *p) {
    PassengerNode *node = (PassengerNode *)malloc(sizeof(PassengerNode));
    if (!node) return NULL;
    node->data = *p;
    node->next = NULL;
    if (!list->tail) {
        list->head = node;
        list->tail = node;
    } else {
        list->tail->next = node;
        list->tail = node;
    }
    list->count++;
    return &node->data;
}

Passenger *passenger_find_by_id(AppState *app, int passengerId) {
    PassengerNode *cur = app->passengers.head;
    while (cur) {
        if (cur->data.passengerId == passengerId) return &cur->data;
        cur = cur->next;
    }
    return NULL;
}

void passengers_to_json(const AppState *app, const char *query, StrBuf *out) {
    sb_append_str(out, "{\"count\":");
    int matched = 0;
    StrBuf items;
    sb_init(&items, 1024);

    PassengerNode *cur = app->passengers.head;
    while (cur) {
        const Passenger *p = &cur->data;
        if (!query || !*query ||
            raahi_str_icontains(p->name, query) ||
            raahi_str_icontains(p->currentStatus, query)) {
            if (matched++) sb_append_char(&items, ',');
            sb_append_fmt(&items, "{\"passengerId\":%d,\"name\":", p->passengerId);
            sb_append_json_str(&items, p->name);
            sb_append_fmt(&items, ",\"age\":%d,\"gender\":", p->age);
            sb_append_json_str(&items, p->gender);
            sb_append_str(&items, ",\"berthPref\":");
            sb_append_json_str(&items, p->berthPref);
            sb_append_fmt(&items, ",\"pnr\":%lld,\"trainNumber\":%d,\"classCode\":",
                          (long long)p->pnr, p->trainNumber);
            sb_append_json_str(&items, p->classCode);
            sb_append_str(&items, ",\"coach\":");
            sb_append_json_str(&items, p->coach);
            sb_append_fmt(&items, ",\"seatNumber\":%d,\"status\":", p->seatNumber);
            sb_append_json_str(&items, p->currentStatus);
            sb_append_fmt(&items, ",\"wlPosition\":%d,\"createdAt\":", p->currentWLPos);
            sb_append_json_str(&items, p->createdAt);
            sb_append_char(&items, '}');
        }
        cur = cur->next;
    }

    sb_append_fmt(out, "%d,\"total\":%d,\"passengers\":[%s]}",
                  matched, app->passengers.count, items.data ? items.data : "");
    sb_free(&items);
}
