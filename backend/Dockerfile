# Backend Dockerfile for SIS
FROM rust:1.91-bookworm AS builder

WORKDIR /app

# Install dependencies
RUN apt-get update && apt-get install -y pkg-config libssl-dev

# Create workspace structure
COPY Cargo.toml Cargo.lock ./
COPY backend ./backend

# Modify workspace to only include backend
RUN sed -i 's/members = \["backend", "desktop\/src-tauri"\]/members = ["backend"]/' Cargo.toml

# Build the application
WORKDIR /app/backend
RUN cargo build --release 2>&1

# Verify the binary was created
RUN ls -la /app/backend/target/release/

# Runtime stage
FROM debian:bookworm-slim

WORKDIR /app

# Install runtime dependencies
RUN apt-get update && apt-get install -y ca-certificates libssl3 wget && rm -rf /var/lib/apt/lists/*

# Copy binary from builder
COPY --from=builder /app/backend/target/release/sis-server /app/sis-server

# Copy config files
COPY backend/config ./config

EXPOSE 8080

CMD ["./sis-server"]
