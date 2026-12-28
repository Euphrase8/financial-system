package identity

import (
	"net/http"

	"github.com/gin-gonic/gin"

	"financial-system/backend/internal/platform/middleware"
	"financial-system/backend/internal/platform/request"
	"financial-system/backend/internal/platform/response"
)

func visitOf(c *gin.Context) Visit {
	return Visit{Address: c.ClientIP(), Device: deviceName(c.Request.UserAgent()), OldToken: tokenFrom(c.Request), PinToken: pinTokenFrom(c.Request)}
}

// options tells the sign-in pages which of them this server can serve.
func (h *Handler) options(c *gin.Context) {
	response.Data(c, http.StatusOK, gin.H{"recovery": h.service.options.Mail != nil, "two_step": h.service.vault != nil})
}

// do reads a body, runs the work and answers without content.
func do[T any](c *gin.Context, work func(req T) error) {
	var req T
	err := request.JSON(c, &req)
	if err == nil {
		err = work(req)
	}
	if err != nil {
		response.Fail(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

type emailRequest struct {
	Email string `json:"email"`
}

type tokenRequest struct {
	Token string `json:"token"`
}

type codeRequest struct {
	Code string `json:"code"`
}

func (h *Handler) verify(c *gin.Context) {
	var req VerifyRequest
	if err := request.JSON(c, &req); err != nil {
		response.Fail(c, err)
		return
	}
	token, err := h.service.FinishSignIn(c.Request.Context(), visitOf(c), req)
	h.signedIn(c, http.StatusOK, token, err)
}

func (h *Handler) verifyEmail(c *gin.Context) {
	do(c, func(req tokenRequest) error {
		return h.service.VerifyEmail(c.Request.Context(), c.ClientIP(), req.Token)
	})
}

func (h *Handler) forgotPassword(c *gin.Context) {
	do(c, func(req emailRequest) error { return h.service.AskReset(c.Request.Context(), c.ClientIP(), req.Email) })
}

func (h *Handler) resetPassword(c *gin.Context) {
	do(c, func(req ResetRequest) error { return h.service.Reset(c.Request.Context(), c.ClientIP(), req) })
}

func (h *Handler) askVerification(c *gin.Context) {
	if err := h.service.AskVerification(c.Request.Context(), middleware.Caller(c).UserID); err != nil {
		response.Fail(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

func (h *Handler) devices(c *gin.Context) {
	list, err := h.service.Devices(c.Request.Context(), middleware.Caller(c))
	response.Reply(c, http.StatusOK, list, err)
}

func (h *Handler) startTwoStep(c *gin.Context) {
	var req DeleteRequest
	if err := request.JSON(c, &req); err != nil {
		response.Fail(c, err)
		return
	}
	start, err := h.service.StartTwoStep(c.Request.Context(), middleware.Caller(c).UserID, req.Password)
	response.Reply(c, http.StatusOK, start, err)
}

func (h *Handler) confirmTwoStep(c *gin.Context) {
	var req codeRequest
	if err := request.JSON(c, &req); err != nil {
		response.Fail(c, err)
		return
	}
	codes, err := h.service.ConfirmTwoStep(c.Request.Context(), middleware.Caller(c), req.Code)
	response.Reply(c, http.StatusOK, gin.H{"recovery_codes": codes}, err)
}

func (h *Handler) stopTwoStep(c *gin.Context) {
	do(c, func(req DeleteRequest) error {
		return h.service.StopTwoStep(c.Request.Context(), middleware.Caller(c).UserID, req.Password)
	})
}

func (h *Handler) passkeys(c *gin.Context) {
	list, err := h.service.Passkeys(c.Request.Context(), middleware.Caller(c))
	response.Reply(c, http.StatusOK, list, err)
}

func (h *Handler) startPasskey(c *gin.Context) {
	var req DeleteRequest
	if err := request.JSON(c, &req); err != nil {
		response.Fail(c, err)
		return
	}
	question, err := h.service.StartPasskey(c.Request.Context(), middleware.Caller(c).UserID, req.Password)
	response.Reply(c, http.StatusOK, question, err)
}

func (h *Handler) finishPasskey(c *gin.Context) {
	do(c, func(req PasskeyAnswer) error {
		return h.service.FinishPasskey(c.Request.Context(), middleware.Caller(c).UserID, deviceName(c.Request.UserAgent()), req)
	})
}

func (h *Handler) startPasskeySignIn(c *gin.Context) {
	question, err := h.service.StartPasskeySignIn(c.Request.Context(), c.ClientIP())
	response.Reply(c, http.StatusOK, question, err)
}

func (h *Handler) finishPasskeySignIn(c *gin.Context) {
	var req PasskeyAnswer
	if err := request.JSON(c, &req); err != nil {
		response.Fail(c, err)
		return
	}
	token, err := h.service.FinishPasskeySignIn(c.Request.Context(), visitOf(c), req)
	h.signedIn(c, http.StatusOK, token, err)
}
