package wealth

import (
	"context"
	"net/http"

	"github.com/gin-gonic/gin"

	"financial-system/backend/internal/platform/middleware"
	"financial-system/backend/internal/platform/request"
	"financial-system/backend/internal/platform/response"
)

type Handler struct{ service *Service }

func NewHandler(service *Service) *Handler { return &Handler{service: service} }

// Register expects a group that already requires a session.
func (h *Handler) Register(group *gin.RouterGroup) {
	s := h.service
	group.GET("/goals", list(s.Goals))
	group.POST("/goals", create(s.CreateGoal))
	group.GET("/goals/:id", open(s.Goal))
	group.PATCH("/goals/:id", change(s.UpdateGoal))
	group.POST("/goals/:id/moves", change(s.MoveGoal))

	group.GET("/investments", list(s.Investments))
	group.POST("/investments", create(s.CreateInvestment))
	group.GET("/investments/:id", open(s.Investment))
	group.PATCH("/investments/:id", change(s.UpdateInvestment))
	group.POST("/investments/:id/payments", change(s.Pay))
	group.POST("/investments/:id/returns", change(s.Return))
	group.POST("/investments/:id/valuations", change(s.Value))
	group.POST("/investments/:id/moves", change(s.MoveInvestment))

	group.GET("/debts", list(s.Debts))
	group.POST("/debts", create(s.CreateDebt))
	group.PATCH("/debts/:id", change(s.UpdateDebt))
	group.POST("/debts/:id/repayments", change(s.Repay))

	group.GET("/distribution-rules", list(s.Rules))
	group.PUT("/distribution-rules", send(s.SetRules))
	group.POST("/distribution-rules/preview", send(s.Preview))
}

// The routes differ only in their service method, so each shape is written once.

func list[Out any](load func(ctx context.Context, userID string) (Out, error)) gin.HandlerFunc {
	return func(c *gin.Context) {
		data, err := load(c.Request.Context(), middleware.Caller(c).UserID)
		response.Reply(c, http.StatusOK, data, err)
	}
}

func open[Out any](load func(ctx context.Context, userID, id string) (Out, error)) gin.HandlerFunc {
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

func change[In, Out any](write func(ctx context.Context, userID, id string, req In) (Out, error)) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req In
		if id, ok := request.PathAndBody(c, &req); ok {
			data, err := write(c.Request.Context(), middleware.Caller(c).UserID, id, req)
			response.Reply(c, http.StatusOK, data, err)
		}
	}
}

func send[In, Out any](write func(ctx context.Context, userID string, req In) (Out, error)) gin.HandlerFunc {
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

func create[In, Out any](write func(ctx context.Context, userID string, req In) (Out, bool, error)) gin.HandlerFunc {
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
