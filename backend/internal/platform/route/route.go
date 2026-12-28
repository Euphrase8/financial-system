// Package route turns service methods into HTTP handlers. Most routes differ only in the
// method they call, so each shape is written once.
package route

import (
	"context"
	"net/http"

	"github.com/gin-gonic/gin"

	"financial-system/backend/internal/platform/middleware"
	"financial-system/backend/internal/platform/request"
	"financial-system/backend/internal/platform/response"
)

// List answers with what the person has.
func List[Out any](load func(ctx context.Context, userID string) (Out, error)) gin.HandlerFunc {
	return func(c *gin.Context) {
		data, err := load(c.Request.Context(), middleware.Caller(c).UserID)
		response.Reply(c, http.StatusOK, data, err)
	}
}

// Open answers with the record named in the path.
func Open[Out any](load func(ctx context.Context, userID, id string) (Out, error)) gin.HandlerFunc {
	return func(c *gin.Context) {
		id, err := request.ID(c)
		if err != nil {
			response.Fail(c, err)
			return
		}
		data, err := load(c.Request.Context(), middleware.Caller(c).UserID, id)
		response.Reply(c, http.StatusOK, data, err)
	}
}

// Remove deletes the record named in the path and answers without a body.
func Remove(remove func(ctx context.Context, userID, id string) error) gin.HandlerFunc {
	return func(c *gin.Context) {
		id, err := request.ID(c)
		if err == nil {
			err = remove(c.Request.Context(), middleware.Caller(c).UserID, id)
		}
		if err != nil {
			response.Fail(c, err)
			return
		}
		c.Status(http.StatusNoContent)
	}
}

// Change reads a body for the record named in the path.
func Change[In, Out any](write func(ctx context.Context, userID, id string, req In) (Out, error)) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req In
		if id, ok := request.PathAndBody(c, &req); ok {
			data, err := write(c.Request.Context(), middleware.Caller(c).UserID, id, req)
			response.Reply(c, http.StatusOK, data, err)
		}
	}
}

// Send reads a body and answers 200.
func Send[In, Out any](write func(ctx context.Context, userID string, req In) (Out, error)) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req In
		if err := request.JSON(c, &req); err != nil {
			response.Fail(c, err)
			return
		}
		data, err := write(c.Request.Context(), middleware.Caller(c).UserID, req)
		response.Reply(c, http.StatusOK, data, err)
	}
}

// Create answers 201, or 200 when the same client_id was stored before.
func Create[In, Out any](write func(ctx context.Context, userID string, req In) (Out, bool, error)) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req In
		if err := request.JSON(c, &req); err != nil {
			response.Fail(c, err)
			return
		}
		data, created, err := write(c.Request.Context(), middleware.Caller(c).UserID, req)
		response.Reply(c, response.Created(created), data, err)
	}
}
