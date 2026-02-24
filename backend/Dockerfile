FROM ubuntu:22.04

# Avoid prompts during apt installation
ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y \
    build-essential \
    cmake \
    libssl-dev \
    libsqlite3-dev \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY . /app

RUN mkdir -p build && cd build && cmake .. && make -j$(nproc)

WORKDIR /app/build

# Use a separate directory for the database volume to persist data
RUN mkdir -p /data

EXPOSE 8080

CMD ["./sis_server", "--host", "0.0.0.0", "--port", "8080", "--db", "/data/sis.db"]
