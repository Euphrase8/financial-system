package capture

import (
	"encoding/json"
	"errors"
	"io"
	"mime"
	"net/http"

	"github.com/gin-gonic/gin"

	"financial-system/backend/internal/platform/middleware"
	"financial-system/backend/internal/platform/request"
	"financial-system/backend/internal/platform/response"
	"financial-system/backend/internal/platform/route"
)

// Register expects a group that already requires a session.
func Register(group *gin.RouterGroup, s *Service) {
	group.POST("/capture/sms", route.Send(s.AddMessages))
	group.GET("/capture/messages", route.List(s.Messages))
	group.POST("/capture/messages/:id/ignore", route.Remove(s.Ignore))
	group.POST("/capture/messages/:id/link", route.Change(s.Link))

	group.POST("/capture/import", preview(s))
	group.POST("/capture/import/save", route.Send(s.Save))

	group.GET("/attachments", files(s))
	group.POST("/attachments", attach(s))
	group.GET("/attachments/:id", open(s))
	group.DELETE("/attachments/:id", route.Remove(s.RemoveFile))
}

// upload reads the one file of a form. The body itself is limited by the middleware.
func upload(c *gin.Context) ([]byte, error) {
	header, err := c.FormFile("file")
	if err != nil {
		if tooLarge := (*http.MaxBytesError)(nil); errors.As(err, &tooLarge) {
			return nil, fileError("The file is larger than 5 MB")
		}
		return nil, fileError("Choose a file")
	}
	if header.Size > maxFile {
		return nil, fileError("The file is larger than 5 MB")
	}
	source, err := header.Open()
	if err != nil {
		return nil, fileError("Choose a file")
	}
	defer func() { _ = source.Close() }()
	content, err := io.ReadAll(io.LimitReader(source, maxFile+1))
	if err != nil {
		return nil, fileError("The file did not arrive whole. Try again.")
	}
	return content, nil
}

func preview(s *Service) gin.HandlerFunc {
	return func(c *gin.Context) {
		content, err := upload(c)
		if err != nil {
			response.Fail(c, err)
			return
		}
		var chosen *Columns
		if text := c.PostForm("columns"); text != "" {
			columns := noColumns()
			if json.Unmarshal([]byte(text), &columns) != nil {
				response.Fail(c, response.ErrBadRequest)
				return
			}
			chosen = &columns
		}
		answer, err := s.Preview(c.Request.Context(), middleware.Caller(c).UserID, c.PostForm("account_id"), content, chosen)
		response.Reply(c, http.StatusOK, answer, err)
	}
}

func attach(s *Service) gin.HandlerFunc {
	return func(c *gin.Context) {
		content, err := upload(c)
		if err != nil {
			response.Fail(c, err)
			return
		}
		owner := Owner{TransactionID: c.PostForm("transaction_id"), InvestmentID: c.PostForm("investment_id")}
		saved, created, err := s.Attach(c.Request.Context(), middleware.Caller(c).UserID, c.PostForm("client_id"), owner, content)
		response.Reply(c, response.Created(created), saved, err)
	}
}

func files(s *Service) gin.HandlerFunc {
	return func(c *gin.Context) {
		owner := Owner{TransactionID: c.Query("transaction_id"), InvestmentID: c.Query("investment_id")}
		list, err := s.Attachments(c.Request.Context(), middleware.Caller(c).UserID, owner)
		response.Reply(c, http.StatusOK, list, err)
	}
}

func open(s *Service) gin.HandlerFunc {
	return func(c *gin.Context) {
		id, err := request.ID(c)
		if err != nil {
			response.Fail(c, err)
			return
		}
		found, err := s.OpenFile(c.Request.Context(), middleware.Caller(c).UserID, id)
		if err != nil {
			response.Fail(c, err)
			return
		}
		// Always a download, so a file can never run as a page of this site.
		c.Header("Content-Disposition", mime.FormatMediaType("attachment", map[string]string{"filename": found.FileName}))
		c.Data(http.StatusOK, found.ContentType, found.Content)
	}
}
