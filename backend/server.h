#ifndef RAAHI_SERVER_H
#define RAAHI_SERVER_H

/* Start the RAAHI HTTP server on the given port (blocks until terminated). */
int server_start(int port, const char* frontend_dir);

#endif /* RAAHI_SERVER_H */
