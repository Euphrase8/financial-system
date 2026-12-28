// Package once lets modules that answer together load shared rows one time. A cache
// lives in the context of one read-only answer. Without one, everything loads fresh,
// so a write never works with an old value.
package once

import (
	"context"
	"sync"

	"gorm.io/gorm"
)

type cacheKey struct{}

type cache struct {
	mu     sync.Mutex
	values map[string]any
}

// Remember starts a cache. Use it only around a read-only transaction.
func Remember(ctx context.Context) context.Context {
	return context.WithValue(ctx, cacheKey{}, &cache{values: map[string]any{}})
}

// Load runs the query, or returns what it gave before in the same answer. Callers must
// not change the value, because others hold it too.
func Load[T any](tx *gorm.DB, key string, query func() (T, error)) (T, error) {
	found, ok := tx.Statement.Context.Value(cacheKey{}).(*cache)
	if !ok {
		return query()
	}
	found.mu.Lock()
	stored, known := found.values[key].(T)
	found.mu.Unlock()
	if known {
		return stored, nil
	}
	value, err := query()
	if err == nil {
		found.mu.Lock()
		found.values[key] = value
		found.mu.Unlock()
	}
	return value, err
}
