#ifndef RAAHI_JSON_HANDLER_H
#define RAAHI_JSON_HANDLER_H

#include <stddef.h>

typedef struct {
    char* data;
    size_t len;
    size_t cap;
} JsonBuf;

void jbuf_init(JsonBuf* jb, size_t initial_cap);
void jbuf_free(JsonBuf* jb);
void jbuf_append(JsonBuf* jb, const char* str);
void jbuf_appendf(JsonBuf* jb, const char* fmt, ...);
void jbuf_append_escaped(JsonBuf* jb, const char* str);

/* Minimal JSON object field extractors for flat/simple request bodies */
int json_get_string(const char* json, const char* key, char* out, size_t out_size);
int json_get_int(const char* json, const char* key, int* out);
int json_get_double(const char* json, const char* key, double* out);

#endif /* RAAHI_JSON_HANDLER_H */
