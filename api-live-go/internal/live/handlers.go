package live

import (
	"context"
	"net/http"
	"time"

	"github.com/coder/websocket"
	"github.com/coder/websocket/wsjson"
)

// Upgrades an HTTP request and sends live batches until the client disconnects.
func (h *Hub) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	conn, err := websocket.Accept(w, r, nil)
	if err != nil {
		return
	}
	defer conn.CloseNow()

	// The socket has its own lifetime after the HTTP upgrade. CloseRead handles
	// ping and close frames and cancels this context when the socket closes.
	ctx := conn.CloseRead(context.Background())

	client := &liveClient{
		history: make(chan Batch, 1),
		out:     make(chan []byte, 16),
	}
	select {
	case h.join <- client:
	case <-h.done:
		return
	case <-ctx.Done():
		return
	}
	defer func() {
		select {
		case h.leave <- client:
		case <-h.done:
		}
	}()

	// Send the backlog before reading live batches queued during the write.
	select {
	case history := <-client.history:
		writeCtx, cancel := context.WithTimeout(ctx, 10*time.Second)
		err := wsjson.Write(writeCtx, conn, history)
		cancel()
		if err != nil {
			return
		}
	case <-h.done:
		return
	case <-ctx.Done():
		return
	}

	// Detect a lost browser connection even when there are no AIS updates.
	ping := time.NewTicker(30 * time.Second)
	defer ping.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ping.C:
			pingCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
			err := conn.Ping(pingCtx)
			cancel()
			if err != nil {
				return
			}
		case payload, ok := <-client.out:
			if !ok {
				return
			}
			writeCtx, cancel := context.WithTimeout(ctx, 2*time.Second)
			err := conn.Write(writeCtx, websocket.MessageText, payload)
			cancel()
			if err != nil {
				return
			}
		}
	}
}
