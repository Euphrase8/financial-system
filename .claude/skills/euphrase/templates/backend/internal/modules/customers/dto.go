package customers

import "time"

type CreateRequest struct {
	Name  string `json:"name"`
	Email string `json:"email"`
}

type Response struct {
	ID        string    `json:"id"`
	Name      string    `json:"name"`
	Email     string    `json:"email"`
	Status    string    `json:"status"`
	CreatedAt time.Time `json:"created_at"`
}

func toResponse(c Customer) Response {
	return Response{ID: c.ID, Name: c.Name, Email: c.Email, Status: c.Status, CreatedAt: c.CreatedAt}
}
