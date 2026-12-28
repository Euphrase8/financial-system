package capture

import (
	"github.com/gin-gonic/gin"

	"financial-system/backend/internal/platform/route"
)

// Register expects a group that already requires a session.
func Register(group *gin.RouterGroup, s *Service) {
	group.POST("/capture/sms", route.Send(s.AddMessages))
	group.GET("/capture/messages", route.List(s.Messages))
	group.POST("/capture/messages/:id/ignore", route.Remove(s.Ignore))
	group.POST("/capture/messages/:id/link", route.Change(s.Link))
}
