FROM golang:1.26-alpine AS build

WORKDIR /src
COPY api-go/go.mod api-go/go.sum ./
RUN go mod download

COPY api-go/cmd ./cmd
RUN CGO_ENABLED=0 go build -mod=readonly -trimpath -o /go-api ./cmd/api

FROM alpine:3.23
COPY --from=build /go-api /usr/local/bin/go-api

USER 65532:65532
EXPOSE 8080
ENTRYPOINT ["/usr/local/bin/go-api"]
