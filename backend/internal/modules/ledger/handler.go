package ledger

import (
	"net/http"
	"slices"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"

	"financial-system/backend/internal/platform/middleware"
	"financial-system/backend/internal/platform/request"
	"financial-system/backend/internal/platform/response"
)

const pageSize = 30

type Handler struct{ service *Service }

func NewHandler(service *Service) *Handler { return &Handler{service: service} }

// Register expects a group that already requires a session.
func (h *Handler) Register(group *gin.RouterGroup) {
	group.GET("/accounts", h.listAccounts)
	group.POST("/accounts", h.createAccount)
	group.PATCH("/accounts/:id", h.updateAccount)
	group.POST("/accounts/:id/checks", h.check)
	group.POST("/accounts/:id/checks/adjust", h.adjust)
	group.GET("/categories", h.listCategories)
	group.POST("/categories", h.createCategory)
	group.PATCH("/categories/:id", h.updateCategory)
	group.GET("/transactions", h.list)
	group.POST("/transactions", h.record)
	group.GET("/transactions/:id", h.get)
	group.PUT("/transactions/:id", h.correct)
	group.POST("/transactions/:id/void", h.void)
}

func reply(c *gin.Context, status int, data any, err error) {
	if err != nil {
		response.Fail(c, err)
		return
	}
	response.Data(c, status, data)
}

// createdOr200 answers 200 when the same client_id was stored before.
func createdOr200(created bool) int {
	if created {
		return http.StatusCreated
	}
	return http.StatusOK
}

// pathID reads the ID of the path and the body together.
func pathID(c *gin.Context, body any) (string, bool) {
	id, err := request.ID(c)
	if err == nil && body != nil {
		err = request.JSON(c, body)
	}
	if err != nil {
		response.Fail(c, err)
		return "", false
	}
	return id, true
}

func (h *Handler) listAccounts(c *gin.Context) {
	var at *time.Time
	if raw := c.Query("at"); raw != "" {
		moment, err := time.Parse(time.RFC3339, raw)
		if err != nil {
			response.Fail(c, response.ErrBadRequest)
			return
		}
		at = &moment
	}
	accounts, err := h.service.ListAccounts(c.Request.Context(), middleware.Caller(c).UserID, at)
	reply(c, http.StatusOK, accounts, err)
}

func (h *Handler) createAccount(c *gin.Context) {
	var req CreateAccountRequest
	if err := request.JSON(c, &req); err != nil {
		response.Fail(c, err)
		return
	}
	account, created, err := h.service.CreateAccount(c.Request.Context(), middleware.Caller(c).UserID, req)
	reply(c, createdOr200(created), account, err)
}

func (h *Handler) updateAccount(c *gin.Context) {
	var req UpdateAccountRequest
	if id, ok := pathID(c, &req); ok {
		account, err := h.service.UpdateAccount(c.Request.Context(), middleware.Caller(c).UserID, id, req)
		reply(c, http.StatusOK, account, err)
	}
}

func (h *Handler) check(c *gin.Context) {
	var req CheckRequest
	if id, ok := pathID(c, &req); ok {
		check, created, err := h.service.Check(c.Request.Context(), middleware.Caller(c).UserID, id, req)
		reply(c, createdOr200(created), check, err)
	}
}

func (h *Handler) adjust(c *gin.Context) {
	var req ClientRequest
	if id, ok := pathID(c, &req); ok {
		view, created, err := h.service.Adjust(c.Request.Context(), middleware.Caller(c).UserID, id, req)
		reply(c, createdOr200(created), view, err)
	}
}

func (h *Handler) listCategories(c *gin.Context) {
	categories, err := h.service.ListCategories(c.Request.Context(), middleware.Caller(c).UserID)
	reply(c, http.StatusOK, categories, err)
}

func (h *Handler) createCategory(c *gin.Context) {
	var req CreateCategoryRequest
	if err := request.JSON(c, &req); err != nil {
		response.Fail(c, err)
		return
	}
	category, created, err := h.service.CreateCategory(c.Request.Context(), middleware.Caller(c).UserID, req)
	reply(c, createdOr200(created), category, err)
}

func (h *Handler) updateCategory(c *gin.Context) {
	var req UpdateCategoryRequest
	if id, ok := pathID(c, &req); ok {
		category, err := h.service.UpdateCategory(c.Request.Context(), middleware.Caller(c).UserID, id, req)
		reply(c, http.StatusOK, category, err)
	}
}

func (h *Handler) list(c *gin.Context) {
	filter, err := readFilter(c)
	if err != nil {
		response.Fail(c, err)
		return
	}
	list, err := h.service.List(c.Request.Context(), middleware.Caller(c).UserID, filter)
	if err != nil {
		response.Fail(c, err)
		return
	}
	c.JSON(http.StatusOK, list)
}

func readFilter(c *gin.Context) (Filter, error) {
	filter := Filter{
		Text: c.Query("q"), AccountID: c.Query("account_id"), CategoryID: c.Query("category_id"), Type: c.Query("type"),
		InvestmentID: c.Query("investment_id"), DebtID: c.Query("debt_id"),
		Corrections: c.Query("corrections") == "true", Page: 1, Limit: pageSize,
	}
	fields := request.Fields{}
	fields.Text("q", filter.Text, 0, 100)
	for _, id := range []string{filter.AccountID, filter.CategoryID, filter.InvestmentID, filter.DebtID} {
		if id != "" && !request.IsID(id) {
			return Filter{}, response.ErrNotFound
		}
	}
	if filter.Type != "" && filter.Type != typeReversal && !slices.Contains(knownTypes(), filter.Type) {
		fields.Add("type", "This type is not known")
	}
	for name, into := range map[string]**time.Time{"from": &filter.From, "to": &filter.To} {
		if raw := c.Query(name); raw != "" {
			day, ok := request.Day(raw)
			if !ok {
				fields.Add(name, "Choose a valid day")
			}
			*into = &day
		}
	}
	for name, limits := range map[string]struct {
		into *int
		high int
	}{"page": {&filter.Page, 100_000}, "limit": {&filter.Limit, 100}} {
		if raw := c.Query(name); raw != "" {
			value, err := strconv.Atoi(raw)
			if err != nil || value < 1 {
				fields.Add(name, "Use a whole number above zero")
				continue
			}
			*limits.into = min(value, limits.high)
		}
	}
	return filter, fields.Err()
}

func knownTypes() []string {
	types := make([]string, 0, len(storedType))
	for _, stored := range storedType {
		types = append(types, stored)
	}
	return types
}

func (h *Handler) record(c *gin.Context) {
	var req EntryRequest
	if err := request.JSON(c, &req); err != nil {
		response.Fail(c, err)
		return
	}
	view, created, err := h.service.Record(c.Request.Context(), middleware.Caller(c).UserID, req)
	reply(c, createdOr200(created), view, err)
}

func (h *Handler) get(c *gin.Context) {
	if id, ok := pathID(c, nil); ok {
		view, err := h.service.Get(c.Request.Context(), middleware.Caller(c).UserID, id)
		reply(c, http.StatusOK, view, err)
	}
}

func (h *Handler) correct(c *gin.Context) {
	var req EntryRequest
	if id, ok := pathID(c, &req); ok {
		view, err := h.service.Correct(c.Request.Context(), middleware.Caller(c).UserID, id, req)
		reply(c, http.StatusOK, view, err)
	}
}

func (h *Handler) void(c *gin.Context) {
	var req ClientRequest
	if id, ok := pathID(c, &req); ok {
		view, err := h.service.Cancel(c.Request.Context(), middleware.Caller(c).UserID, id, req)
		reply(c, http.StatusOK, view, err)
	}
}
