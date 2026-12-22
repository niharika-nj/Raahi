#ifndef RAAHI_SEARCH_SORT_H
#define RAAHI_SEARCH_SORT_H

#include "models.h"

/* Linear Search: find train by trainNumber in unsorted/any array */
int ss_linear_search_train(const Train* arr, int count, int trainNumber);

/* Binary Search: find train by trainNumber in array sorted by trainNumber */
int ss_binary_search_train(const Train* arr, int count, int trainNumber);

/* Bubble Sort: sort train pointers/indices by field ("number", "name", "departure", "distance") */
void ss_bubble_sort_trains(Train* arr, int count, const char* sortBy, int ascending);

/* Selection Sort: sort train array by field ("number", "name", "departure", "distance") */
void ss_selection_sort_trains(Train* arr, int count, const char* sortBy, int ascending);

/* Case-insensitive substring match */
int ss_str_contains_ci(const char* haystack, const char* needle);

#endif /* RAAHI_SEARCH_SORT_H */
