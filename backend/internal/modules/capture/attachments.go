package capture

import (
	"context"
	"fmt"
	"net/http"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/platform/database"
	"financial-system/backend/internal/platform/request"
	"financial-system/backend/internal/platform/response"
)

const maxAttachments = 200 // for one person's entry or investment

// endings are the only file types that are kept. The content decides, not the name.
var endings = map[string]string{"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "application/pdf": ".pdf"}

type AttachmentResponse struct {
	ID          string    `json:"id"`
	FileName    string    `json:"file_name"`
	ContentType string    `json:"content_type"`
	Size        int64     `json:"size"`
	CreatedAt   time.Time `json:"created_at"`
}

// Owner is what a file belongs to: one entry or one investment.
type Owner struct {
	TransactionID string
	InvestmentID  string
}

func (o Owner) check(fields request.Fields) {
	if (o.TransactionID == "") == (o.InvestmentID == "") || !request.IsID(o.TransactionID+o.InvestmentID) {
		fields.Add("transaction_id", "Choose one entry or one investment")
	}
}

const attachmentColumns = "id, file_name, content_type, octet_length(content) AS size, created_at"

func (s *Service) Attach(ctx context.Context, userID, clientID string, owner Owner, content []byte) (saved AttachmentResponse, created bool, err error) {
	fields := request.Fields{}
	fields.ClientID(clientID)
	owner.check(fields)
	kind := http.DetectContentType(content)
	ending, known := endings[kind]
	switch {
	case len(content) == 0:
		fields.Add("file", "The file is empty")
	case len(content) > maxFile:
		fields.Add("file", "The file is larger than 5 MB")
	case !known:
		fields.Add("file", "Choose a photo or a PDF")
	}
	if err := fields.Err(); err != nil {
		return saved, false, err
	}
	err = database.InUserTx(ctx, s.db, userID, true, func(tx *gorm.DB) error {
		if owner.TransactionID != "" {
			if _, err := s.ledger.Find(ctx, tx, owner.TransactionID); err != nil {
				return err
			}
		} else if known, err := s.wealth.HasInvestment(ctx, tx, owner.InvestmentID); err != nil {
			return err
		} else if !known {
			return response.ErrNotFound
		}
		list, err := attachments(tx, owner)
		if err != nil {
			return err
		}
		for _, one := range list {
			if one.ID == clientID {
				saved = one
				return nil
			}
		}
		if len(list) >= maxAttachments {
			return response.Conflict("There are too many files here. Remove one first.")
		}
		name := "file-" + s.now().UTC().Format("20060102-150405") + ending
		err = tx.Raw(`INSERT INTO attachments (id, user_id, transaction_id, investment_id, file_name, content_type, content)
			VALUES (?, ?, nullif(?, '')::uuid, nullif(?, '')::uuid, ?, ?, ?) RETURNING `+attachmentColumns,
			clientID, userID, owner.TransactionID, owner.InvestmentID, name, kind, content).Scan(&saved).Error
		if err != nil {
			return fmt.Errorf("insert attachment: %w", err)
		}
		created = true
		return nil
	})
	return saved, created, err
}

func attachments(tx *gorm.DB, owner Owner) ([]AttachmentResponse, error) {
	list := []AttachmentResponse{}
	err := tx.Raw("SELECT "+attachmentColumns+" FROM attachments WHERE transaction_id = nullif(?, '')::uuid OR investment_id = nullif(?, '')::uuid ORDER BY created_at, id",
		owner.TransactionID, owner.InvestmentID).Scan(&list).Error
	if err != nil {
		return nil, fmt.Errorf("list attachments: %w", err)
	}
	return list, nil
}

func (s *Service) Attachments(ctx context.Context, userID string, owner Owner) (list []AttachmentResponse, err error) {
	fields := request.Fields{}
	owner.check(fields)
	if err := fields.Err(); err != nil {
		return nil, err
	}
	err = database.InUserTx(ctx, s.db, userID, false, func(tx *gorm.DB) error {
		list, err = attachments(tx.WithContext(ctx), owner)
		return err
	})
	return list, err
}

type file struct {
	ID, FileName, ContentType string
	Content                   []byte
}

// OpenFile is limited to the person's own files by row-level security.
func (s *Service) OpenFile(ctx context.Context, userID, id string) (found file, err error) {
	err = database.InUserTx(ctx, s.db, userID, false, func(tx *gorm.DB) error {
		if err := tx.Raw("SELECT id, file_name, content_type, content FROM attachments WHERE id = ?", id).Scan(&found).Error; err != nil {
			return fmt.Errorf("open attachment: %w", err)
		}
		if found.ID == "" {
			return response.ErrNotFound
		}
		return nil
	})
	return found, err
}

func (s *Service) RemoveFile(ctx context.Context, userID, id string) error {
	return database.InUserTx(ctx, s.db, userID, true, func(tx *gorm.DB) error {
		result := tx.Exec("DELETE FROM attachments WHERE id = ?", id)
		if result.Error != nil {
			return fmt.Errorf("remove attachment: %w", result.Error)
		}
		if result.RowsAffected == 0 {
			return response.ErrNotFound
		}
		return nil
	})
}
