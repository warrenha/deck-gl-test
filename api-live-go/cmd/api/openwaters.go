package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"strconv"
	"time"

	"github.com/coder/websocket"
	"github.com/coder/websocket/wsjson"
)

func (c openWatersConfig) stream(ctx context.Context, events chan<- []byte) {
	const maxBackoff = 30 * time.Second
	backoff := time.Second
	for ctx.Err() == nil {
		retryAfter, err := c.streamOnce(ctx, events)
		if ctx.Err() != nil {
			return
		}
		wait := max(backoff, retryAfter)
		log.Printf("Open Waters stream ended: %v. Retrying in %s", err, wait)
		timer := time.NewTimer(wait)
		select {
		case <-ctx.Done():
			timer.Stop()
			return
		case <-timer.C:
		}
		backoff = min(2*backoff, maxBackoff)
	}
}

func (c openWatersConfig) streamOnce(ctx context.Context, events chan<- []byte) (time.Duration, error) {
	log.Printf("Connecting to Open Waters for %s with box %v", c.location, c.bbox)
	dialCtx, cancel := context.WithTimeout(ctx, 10*time.Second)
	conn, response, err := websocket.Dial(dialCtx, c.url, nil)
	cancel()
	if err != nil {
		if response != nil && response.StatusCode == http.StatusTooManyRequests {
			seconds, err := strconv.ParseInt(response.Header.Get("Retry-After"), 10, 32)
			if err == nil && seconds > 0 {
				return time.Duration(seconds) * time.Second, fmt.Errorf("Open Waters returned HTTP %d", response.StatusCode)
			}
			return 30 * time.Second, fmt.Errorf("Open Waters returned HTTP %d", response.StatusCode)
		}
		return 0, err
	}
	defer log.Print("Open Waters stream disconnected")
	defer conn.CloseNow()
	conn.SetReadLimit(256 * 1024)
	log.Print("Open Waters WebSocket connected")

	subscription := struct {
		Type     string       `json:"type"`
		BBox     [][4]float64 `json:"bbox"`
		Snapshot bool         `json:"snapshot"`
	}{Type: "subscribe", BBox: [][4]float64{c.bbox}, Snapshot: true}
	writeCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
	err = wsjson.Write(writeCtx, conn, subscription)
	cancel()
	if err != nil {
		return 0, fmt.Errorf("send subscription: %w", err)
	}

	for receivedEvent := false; ; {
		_, frame, err := conn.Read(ctx)
		if err != nil {
			return 0, err
		}
		var message struct {
			Type  string `json:"type"`
			Role  string `json:"role"`
			Error string `json:"error"`
		}
		if json.Unmarshal(frame, &message) != nil {
			continue
		}
		switch message.Type {
		case "welcome":
			log.Printf("Open Waters welcome received (role %q)", message.Role)
		case "error":
			return 30 * time.Second, fmt.Errorf("Open Waters subscription rejected: %s", message.Error)
		case "event":
			if !receivedEvent {
				log.Print("Receiving Open Waters AIS reports")
				receivedEvent = true
			}
			select {
			case <-ctx.Done():
				return 0, ctx.Err()
			case events <- frame:
			}
		}
	}
}
