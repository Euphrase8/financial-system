package wealth

import (
	"github.com/gin-gonic/gin"

	"financial-system/backend/internal/platform/route"
)

type Handler struct{ service *Service }

func NewHandler(service *Service) *Handler { return &Handler{service: service} }

// Register expects a group that already requires a session.
func (h *Handler) Register(group *gin.RouterGroup) {
	s := h.service
	group.GET("/goals", route.List(s.Goals))
	group.POST("/goals", route.Create(s.CreateGoal))
	group.GET("/goals/:id", route.Open(s.Goal))
	group.PATCH("/goals/:id", route.Change(s.UpdateGoal))
	group.POST("/goals/:id/moves", route.Change(s.MoveGoal))

	group.GET("/investments", route.List(s.Investments))
	group.POST("/investments", route.Create(s.CreateInvestment))
	group.GET("/investments/:id", route.Open(s.Investment))
	group.PATCH("/investments/:id", route.Change(s.UpdateInvestment))
	group.POST("/investments/:id/payments", route.Change(s.Pay))
	group.POST("/investments/:id/returns", route.Change(s.Return))
	group.POST("/investments/:id/valuations", route.Change(s.Value))
	group.POST("/investments/:id/moves", route.Change(s.MoveInvestment))

	group.GET("/debts", route.List(s.Debts))
	group.POST("/debts", route.Create(s.CreateDebt))
	group.PATCH("/debts/:id", route.Change(s.UpdateDebt))
	group.POST("/debts/:id/repayments", route.Change(s.Repay))

	group.GET("/distribution-rules", route.List(s.Rules))
	group.PUT("/distribution-rules", route.Send(s.SetRules))
	group.POST("/distribution-rules/preview", route.Send(s.Preview))
}
