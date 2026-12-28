// Package mail sends short text messages, such as links to reset a password.
package mail

import (
	"context"
	"crypto/rand"
	"crypto/tls"
	"errors"
	"fmt"
	"mime"
	"mime/quotedprintable"
	"net"
	"net/mail"
	"net/smtp"
	"os"
	"path/filepath"
	"strings"
	"time"
)

type Message struct {
	To, Subject, Text string
}

type Sender interface {
	Send(ctx context.Context, message Message) error
}

// SMTP sends through a mail company. The connection is always encrypted.
type SMTP struct {
	Server, User, Password, From string // Server is host:port, 465 or 587
}

func (s SMTP) Send(ctx context.Context, message Message) error {
	host, port, err := net.SplitHostPort(s.Server)
	if err != nil {
		return fmt.Errorf("mail server: %w", err)
	}
	from, err := mail.ParseAddress(s.From)
	if err != nil {
		return fmt.Errorf("mail sender: %w", err)
	}
	content, err := compose(s.From, message)
	if err != nil {
		return err
	}
	settings := &tls.Config{ServerName: host, MinVersion: tls.VersionTLS12}
	dialer := &net.Dialer{Timeout: 10 * time.Second}
	var connection net.Conn
	if port == "465" {
		connection, err = (&tls.Dialer{NetDialer: dialer, Config: settings}).DialContext(ctx, "tcp", s.Server)
	} else {
		connection, err = dialer.DialContext(ctx, "tcp", s.Server)
	}
	if err != nil {
		return fmt.Errorf("reach mail server: %w", err)
	}
	defer func() { _ = connection.Close() }()
	if deadline, ok := ctx.Deadline(); ok {
		_ = connection.SetDeadline(deadline)
	}
	client, err := smtp.NewClient(connection, host)
	if err != nil {
		return fmt.Errorf("greet mail server: %w", err)
	}
	if port != "465" {
		if err := client.StartTLS(settings); err != nil {
			return fmt.Errorf("encrypt mail: %w", err)
		}
	}
	if s.User != "" {
		if err := client.Auth(smtp.PlainAuth("", s.User, s.Password, host)); err != nil {
			return errors.New("mail server refused the sign-in") // the answer could repeat the credentials
		}
	}
	if err := client.Mail(from.Address); err != nil {
		return fmt.Errorf("mail sender: %w", err)
	}
	if err := client.Rcpt(message.To); err != nil {
		return errors.New("mail server refused the address")
	}
	writer, err := client.Data()
	if err != nil {
		return fmt.Errorf("send mail: %w", err)
	}
	if _, err := writer.Write(content); err != nil {
		return fmt.Errorf("send mail: %w", err)
	}
	if err := writer.Close(); err != nil {
		return fmt.Errorf("send mail: %w", err)
	}
	return client.Quit()
}

func compose(from string, message Message) ([]byte, error) {
	to, err := mail.ParseAddress(message.To)
	if err != nil || strings.ContainsAny(message.To+message.Subject+from, "\r\n") {
		return nil, errors.New("mail address is not valid")
	}
	var text strings.Builder
	fmt.Fprintf(&text, "From: %s\r\nTo: %s\r\nSubject: %s\r\nDate: %s\r\nMessage-ID: <%s@mail>\r\n", from, to.String(), mime.QEncoding.Encode("utf-8", message.Subject), time.Now().Format(time.RFC1123Z), rand.Text())
	text.WriteString("MIME-Version: 1.0\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: quoted-printable\r\n\r\n")
	body := quotedprintable.NewWriter(&text)
	if _, err := body.Write([]byte(message.Text)); err != nil {
		return nil, fmt.Errorf("write mail: %w", err)
	}
	if err := body.Close(); err != nil {
		return nil, fmt.Errorf("write mail: %w", err)
	}
	return []byte(text.String()), nil
}

// Folder keeps messages as files, for development without a mail company.
type Folder string

func (f Folder) Send(_ context.Context, message Message) error {
	if err := os.MkdirAll(string(f), 0o700); err != nil {
		return fmt.Errorf("mail folder: %w", err)
	}
	name := time.Now().Format("20060102-150405.000") + ".txt"
	text := fmt.Sprintf("To: %s\nSubject: %s\n\n%s\n", message.To, message.Subject, message.Text)
	return os.WriteFile(filepath.Join(string(f), name), []byte(text), 0o600)
}
