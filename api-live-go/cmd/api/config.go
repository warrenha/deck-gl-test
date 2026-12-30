package main

import (
	"errors"
	"fmt"
	"math"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"
)

type openWatersConfig struct {
	url      string
	location string
	bbox     [4]float64
}

type appConfig struct {
	openWaters      openWatersConfig
	databaseURL     string
	historyDuration time.Duration
}

func loadConfig() (appConfig, error) {
	values, err := readEnvFile(".env")
	if err != nil {
		return appConfig{}, err
	}
	get := func(key string) string {
		if value, exists := os.LookupEnv(key); exists {
			return strings.TrimSpace(value)
		}
		return values[key]
	}

	config := openWatersConfig{url: get("OPEN_WATERS_URL"), location: get("OPEN_WATERS_LOCATION_NAME")}
	if config.url == "" {
		config.url = "wss://ais.openwaters.io/v1/stream"
	}
	endpoint, err := url.Parse(config.url)
	if err != nil || endpoint.Hostname() == "" || (endpoint.Scheme != "ws" && endpoint.Scheme != "wss") {
		return appConfig{}, errors.New("OPEN_WATERS_URL must be a valid ws:// or wss:// URL")
	}
	if config.location == "" {
		return appConfig{}, errors.New("OPEN_WATERS_LOCATION_NAME is required; see .env.example")
	}
	config.bbox, err = parseBoundingBox(get("OPEN_WATERS_BBOX"))
	if err != nil {
		return appConfig{}, err
	}

	historyDuration := 30 * time.Minute
	if value := get("LIVE_HISTORY_DURATION"); value != "" {
		historyDuration, err = time.ParseDuration(value)
		if err != nil || historyDuration <= 0 {
			return appConfig{}, errors.New("LIVE_HISTORY_DURATION must be a positive duration such as 30m or 1h")
		}
	}
	return appConfig{openWaters: config, databaseURL: get("DATABASE_URL"), historyDuration: historyDuration}, nil
}

func readEnvFile(path string) (map[string]string, error) {
	data, err := os.ReadFile(path)
	if err != nil && !errors.Is(err, os.ErrNotExist) {
		return nil, err
	}

	// The local file uses plain KEY=value lines and full-line comments.
	values := make(map[string]string)
	for i, line := range strings.Split(string(data), "\n") {
		line = strings.TrimSpace(line)
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		key, value, ok := strings.Cut(line, "=")
		key = strings.TrimSpace(key)
		if !ok || key == "" {
			return nil, fmt.Errorf("%s line %d: expected KEY=value", path, i+1)
		}
		values[key] = strings.TrimSpace(value)
	}
	return values, nil
}

func parseBoundingBox(value string) ([4]float64, error) {
	var box [4]float64
	parts := strings.Split(value, ",")
	if len(parts) != len(box) {
		return box, errors.New("OPEN_WATERS_BBOX must contain minLat,minLon,maxLat,maxLon; see .env.example")
	}
	for i, part := range parts {
		coordinate, err := strconv.ParseFloat(strings.TrimSpace(part), 64)
		limit := 90.0
		if i%2 == 1 {
			limit = 180
		}
		if err != nil || math.IsNaN(coordinate) || coordinate < -limit || coordinate > limit {
			return box, fmt.Errorf("OPEN_WATERS_BBOX coordinate %d must be between %g and %g", i+1, -limit, limit)
		}
		box[i] = coordinate
	}
	if box[0] >= box[2] || box[1] >= box[3] {
		return box, errors.New("OPEN_WATERS_BBOX minimum coordinates must be less than maximum coordinates")
	}
	return box, nil
}
