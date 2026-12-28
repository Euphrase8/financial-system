// Package ratelimit counts attempts in memory. It fits one API process; more than
// one needs a shared store.
package ratelimit

import (
	"sync"
	"time"
)

const pruneAbove = 10_000

type window struct {
	count int
	ends  time.Time
}

type Limiter struct {
	limit  int
	period time.Duration
	now    func() time.Time

	mu   sync.Mutex
	seen map[string]window
}

func New(limit int, period time.Duration) *Limiter {
	return &Limiter{limit: limit, period: period, now: time.Now, seen: map[string]window{}}
}

// Allow counts one attempt and reports whether it is within the limit. Counting
// first means many attempts at the same moment cannot pass together.
func (l *Limiter) Allow(key string) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	now := l.now()
	if len(l.seen) > pruneAbove {
		for key, old := range l.seen {
			if !now.Before(old.ends) {
				delete(l.seen, key)
			}
		}
	}
	current := l.seen[key]
	if !now.Before(current.ends) {
		current = window{ends: now.Add(l.period)}
	}
	if current.count >= l.limit {
		return false
	}
	current.count++
	l.seen[key] = current
	return true
}

// Reset forgets a key, after a successful sign-in for example.
func (l *Limiter) Reset(key string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	delete(l.seen, key)
}
