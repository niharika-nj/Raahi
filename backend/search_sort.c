#include "search_sort.h"
#include <string.h>
#include <ctype.h>

int ss_str_contains_ci(const char* haystack, const char* needle) {
    if (!needle || !needle[0]) return 1;
    if (!haystack) return 0;
    size_t hlen = strlen(haystack);
    size_t nlen = strlen(needle);
    if (nlen > hlen) return 0;
    for (size_t i = 0; i <= hlen - nlen; i++) {
        size_t j = 0;
        while (j < nlen && tolower((unsigned char)haystack[i + j]) == tolower((unsigned char)needle[j])) {
            j++;
        }
        if (j == nlen) return 1;
    }
    return 0;
}

int ss_linear_search_train(const Train* arr, int count, int trainNumber) {
    for (int i = 0; i < count; i++) {
        if (arr[i].active && arr[i].trainNumber == trainNumber) {
            return i;
        }
    }
    return -1;
}

int ss_binary_search_train(const Train* arr, int count, int trainNumber) {
    int low = 0;
    int high = count - 1;
    while (low <= high) {
        int mid = low + (high - low) / 2;
        if (arr[mid].trainNumber == trainNumber) {
            return arr[mid].active ? mid : -1;
        }
        if (arr[mid].trainNumber < trainNumber) {
            low = mid + 1;
        } else {
            high = mid - 1;
        }
    }
    return -1;
}

static int compare_trains(const Train* a, const Train* b, const char* sortBy) {
    if (!sortBy || strcmp(sortBy, "number") == 0) {
        return (a->trainNumber > b->trainNumber) - (a->trainNumber < b->trainNumber);
    }
    if (strcmp(sortBy, "name") == 0) {
        return strcmp(a->trainName, b->trainName);
    }
    if (strcmp(sortBy, "departure") == 0) {
        return strcmp(a->departureTime, b->departureTime);
    }
    if (strcmp(sortBy, "distance") == 0) {
        return (a->distanceKm > b->distanceKm) - (a->distanceKm < b->distanceKm);
    }
    return (a->trainNumber > b->trainNumber) - (a->trainNumber < b->trainNumber);
}

void ss_bubble_sort_trains(Train* arr, int count, const char* sortBy, int ascending) {
    for (int i = 0; i < count - 1; i++) {
        int swapped = 0;
        for (int j = 0; j < count - i - 1; j++) {
            int cmp = compare_trains(&arr[j], &arr[j + 1], sortBy);
            if ((ascending && cmp > 0) || (!ascending && cmp < 0)) {
                Train tmp = arr[j];
                arr[j] = arr[j + 1];
                arr[j + 1] = tmp;
                swapped = 1;
            }
        }
        if (!swapped) break;
    }
}

void ss_selection_sort_trains(Train* arr, int count, const char* sortBy, int ascending) {
    for (int i = 0; i < count - 1; i++) {
        int bestIdx = i;
        for (int j = i + 1; j < count; j++) {
            int cmp = compare_trains(&arr[j], &arr[bestIdx], sortBy);
            if ((ascending && cmp < 0) || (!ascending && cmp > 0)) {
                bestIdx = j;
            }
        }
        if (bestIdx != i) {
            Train tmp = arr[i];
            arr[i] = arr[bestIdx];
            arr[bestIdx] = tmp;
        }
    }
}
