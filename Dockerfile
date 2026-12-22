FROM gcc:13-bookworm

WORKDIR /app
COPY . .

WORKDIR /app/backend
RUN make

EXPOSE 8080
CMD ["sh", "-c", "./raahi_server ${PORT:-8080} ../data ../frontend"]
