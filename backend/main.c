#include "file_manager.h"
#include "server.h"
#include <stdio.h>
#include <stdlib.h>

int main(int argc, char** argv) {
    int port = 8080;
    const char* data_dir = "../data";
    const char* frontend_dir = "../frontend";

    if (argc >= 2) {
        int p = atoi(argv[1]);
        if (p > 0 && p < 65536) port = p;
    }
    if (argc >= 3) data_dir = argv[2];
    if (argc >= 4) frontend_dir = argv[3];

    fm_init_data_dir(data_dir);
    fm_load_all();

    return server_start(port, frontend_dir);
}
