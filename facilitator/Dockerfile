# Dockerfile for x402 Facilitator
FROM golang:1.21-alpine AS builder

WORKDIR /app

# Install dependencies
RUN apk add --no-cache git

# Copy go mod files
COPY go.mod go.sum ./
RUN go mod download

# Copy source and build
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -o x402-facilitator ./cmd/facilitator

# Production image
FROM alpine:latest

WORKDIR /app

# Install ca certificates
RUN apk --no-cache add ca-certificates

# Copy binary from builder
COPY --from=builder /app/x402-facilitator .

EXPOSE 9090

CMD ["./x402-facilitator"]
