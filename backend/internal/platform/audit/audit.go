// Package audit records sensitive actions. Never pass passwords, tokens or amounts.
package audit

import (
	"context"
	"fmt"

	"gorm.io/gorm"
)

type requestIDKey struct{}

func WithRequestID(ctx context.Context, id string) context.Context {
	return context.WithValue(ctx, requestIDKey{}, id)
}

// Record joins the caller's transaction, so an action and its record are saved together.
func Record(ctx context.Context, tx *gorm.DB, userID, action, recordType, recordID string) error {
	requestID, _ := ctx.Value(requestIDKey{}).(string)
	err := tx.WithContext(ctx).Exec(
		`INSERT INTO audit_events (user_id, action, record_type, record_id, request_id) VALUES (?, ?, ?, ?, ?)`,
		userID, action, recordType, recordID, requestID).Error
	if err != nil {
		return fmt.Errorf("record %s: %w", action, err)
	}
	return nil
}
