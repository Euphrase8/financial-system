// Package response is the only place that shapes API replies.
package response

import (
	"errors"
	"log/slog"
	"net/http"

	"github.com/gin-gonic/gin"
)

// RequestIDKey is the Gin context key set by the request ID middleware.
const RequestIDKey = "request_id"

// Error is a failure that is safe to show to a client.
type Error struct {
	Status  int
	Code    string
	Message string
	Fields  map[string]string
}

func (e *Error) Error() string { return e.Code + ": " + e.Message }

var (
	ErrUnauthorized = &Error{Status: http.StatusUnauthorized, Code: "unauthorized", Message: "Sign in to continue"}
	ErrForbidden    = &Error{Status: http.StatusForbidden, Code: "forbidden", Message: "You do not have access to this action"}
	ErrNotFound     = &Error{Status: http.StatusNotFound, Code: "not_found", Message: "Record not found"}
	ErrTooMany      = &Error{Status: http.StatusTooManyRequests, Code: "too_many_requests", Message: "Too many attempts. Wait a while, then try again."}
	ErrBadRequest   = &Error{Status: http.StatusBadRequest, Code: "bad_request", Message: "The request is not valid"}
)

func Conflict(message string) *Error {
	return &Error{Status: http.StatusConflict, Code: "conflict", Message: message}
}

func Invalid(fields map[string]string) *Error {
	return &Error{
		Status: http.StatusUnprocessableEntity, Code: "validation_error",
		Message: "Check the highlighted fields", Fields: fields,
	}
}

type errorBody struct {
	Code      string            `json:"code"`
	Message   string            `json:"message"`
	Fields    map[string]string `json:"fields,omitempty"`
	RequestID string            `json:"request_id,omitempty"`
}

func Data(c *gin.Context, status int, data any) { c.JSON(status, gin.H{"data": data}) }

// Reply sends the data, or the error when there is one.
func Reply(c *gin.Context, status int, data any, err error) {
	if err != nil {
		Fail(c, err)
		return
	}
	Data(c, status, data)
}

// Created answers 200 when the same client_id was stored before.
func Created(created bool) int {
	if created {
		return http.StatusCreated
	}
	return http.StatusOK
}

func List(c *gin.Context, data any, total int64, page, limit int) {
	c.JSON(http.StatusOK, gin.H{"data": data, "total": total, "page": page, "limit": limit})
}

// Fail sends safe errors as they are. Anything else is logged and hidden.
func Fail(c *gin.Context, err error) {
	var safe *Error
	if !errors.As(err, &safe) {
		slog.ErrorContext(c.Request.Context(), "request failed",
			"error", err, "request_id", c.GetString(RequestIDKey), "route", c.FullPath())
		safe = &Error{
			Status: http.StatusInternalServerError, Code: "internal",
			Message: "Something failed on our side. Try again.",
		}
	}
	c.AbortWithStatusJSON(safe.Status, gin.H{"error": errorBody{
		Code: safe.Code, Message: safe.Message, Fields: safe.Fields, RequestID: c.GetString(RequestIDKey),
	}})
}
