package ratelimit

import (
	"testing"
	"time"
)

func TestLimiter(t *testing.T) {
	now := time.Date(2026, 12, 28, 8, 0, 0, 0, time.UTC)
	limiter := New(2, time.Minute)
	limiter.now = func() time.Time { return now }

	if !limiter.Allow("a") || !limiter.Allow("a") || limiter.Allow("a") {
		t.Fatal("want two allowed, then refused")
	}
	if !limiter.Allow("b") {
		t.Fatal("keys must be separate")
	}
	limiter.Reset("a")
	if !limiter.Allow("a") {
		t.Fatal("reset must allow again")
	}
	limiter.Allow("a")
	now = now.Add(time.Minute)
	if !limiter.Allow("a") {
		t.Fatal("a new period must allow again")
	}
}
