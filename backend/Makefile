CC = gcc
CFLAGS = -Wall -Wextra -O2 -std=c11 -I.
TARGET = raahi_server.exe
SRCS = main.c server.c file_manager.c train.c booking.c waiting_list.c search_sort.c json_handler.c

ifeq ($(OS),Windows_NT)
	LDFLAGS = -lws2_32
else
	TARGET = raahi_server
	LDFLAGS =
endif

all: $(TARGET)

$(TARGET): $(SRCS)
	$(CC) $(CFLAGS) -o $(TARGET) $(SRCS) $(LDFLAGS)

clean:
	rm -f $(TARGET) *.o
