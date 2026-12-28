package middleware

import (
	"net/http"

	"github.com/gin-gonic/gin"

	"app/backend/internal/platform/response"
)

const principalKey = "principal"

// Principal is the verified caller. Tenant and permissions come only from here.
type Principal struct {
	UserID         string
	OrganizationID string
	Permissions    map[string]bool
}

// Authenticator resolves a session. The auth module implements it.
type Authenticator interface {
	Authenticate(r *http.Request) (Principal, error)
}

// DenyAll refuses everyone. It keeps a new project closed until the auth
// module exists.
type DenyAll struct{}

func (DenyAll) Authenticate(*http.Request) (Principal, error) {
	return Principal{}, response.ErrUnauthorized
}

func RequireAuth(auth Authenticator) gin.HandlerFunc {
	return func(c *gin.Context) {
		principal, err := auth.Authenticate(c.Request)
		if err != nil {
			response.Fail(c, err)
			return
		}
		if principal.UserID == "" || principal.OrganizationID == "" {
			response.Fail(c, response.ErrUnauthorized)
			return
		}
		c.Set(principalKey, principal)
		c.Next()
	}
}

// RequirePermission checks the action. Repositories still apply data scope.
func RequirePermission(permission string) gin.HandlerFunc {
	return func(c *gin.Context) {
		if !Caller(c).Permissions[permission] {
			response.Fail(c, response.ErrForbidden)
			return
		}
		c.Next()
	}
}

// Caller returns the verified principal, or an empty one with no access.
func Caller(c *gin.Context) Principal {
	value, _ := c.Get(principalKey)
	principal, _ := value.(Principal)
	return principal
}
