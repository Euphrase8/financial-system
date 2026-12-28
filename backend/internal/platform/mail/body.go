package mail

import (
	_ "embed"
	"encoding/base64"
	"html/template"
	"io"
	"mime/multipart"
	"mime/quotedprintable"
	"net/textproto"
	"strings"
)

// The logo travels inside the message, so opening it calls no server. `npm run icons` makes the file.
//
//go:embed mark.png
var mark []byte

var page = template.Must(template.New("mail").Parse(`<!doctype html>
<html><body style="margin:0;padding:32px 20px;background:#ffffff;color:#18181b;font:16px/1.6 -apple-system,'Segoe UI',Roboto,Arial,sans-serif">
<div style="max-width:480px;margin:0 auto">
<img src="cid:mark@mail" width="48" height="48" alt="" style="display:block;margin-bottom:24px">
{{range .}}{{if .Link}}<p style="margin:0 0 16px;word-break:break-all"><a href="{{.Text}}" style="color:#13713a">{{.Text}}</a></p>
{{else}}<p style="margin:0 0 16px">{{.Text}}</p>
{{end}}{{end}}</div></body></html>
`))

type paragraph struct {
	Text string
	Link bool
}

// writeBody writes the text twice: plain, and as a page with the logo. The mail program shows the one it can.
func writeBody(w *strings.Builder, text string) error {
	var paragraphs []paragraph
	for _, part := range strings.Split(text, "\n\n") {
		link := (strings.HasPrefix(part, "https://") || strings.HasPrefix(part, "http://")) && !strings.ContainsAny(part, " \n")
		paragraphs = append(paragraphs, paragraph{Text: part, Link: link})
	}
	var html strings.Builder
	if err := page.Execute(&html, paragraphs); err != nil {
		return err
	}

	both := multipart.NewWriter(w)
	w.WriteString("Content-Type: multipart/alternative; boundary=" + both.Boundary() + "\r\n\r\n")
	if err := addText(both, "text/plain", text); err != nil {
		return err
	}
	var inner strings.Builder
	related := multipart.NewWriter(&inner)
	if err := addText(related, "text/html", html.String()); err != nil {
		return err
	}
	image, err := related.CreatePart(textproto.MIMEHeader{
		"Content-Type": {"image/png"}, "Content-Transfer-Encoding": {"base64"},
		"Content-Id": {"<mark@mail>"}, "Content-Disposition": {"inline; filename=logo.png"},
	})
	if err != nil {
		return err
	}
	for code := base64.StdEncoding.EncodeToString(mark); code != ""; {
		n := min(76, len(code))
		if _, err := io.WriteString(image, code[:n]+"\r\n"); err != nil {
			return err
		}
		code = code[n:]
	}
	if err := related.Close(); err != nil {
		return err
	}
	part, err := both.CreatePart(textproto.MIMEHeader{"Content-Type": {"multipart/related; type=\"text/html\"; boundary=" + related.Boundary()}})
	if err != nil {
		return err
	}
	if _, err := io.WriteString(part, inner.String()); err != nil {
		return err
	}
	return both.Close()
}

func addText(to *multipart.Writer, kind, text string) error {
	part, err := to.CreatePart(textproto.MIMEHeader{"Content-Type": {kind + "; charset=utf-8"}, "Content-Transfer-Encoding": {"quoted-printable"}})
	if err != nil {
		return err
	}
	body := quotedprintable.NewWriter(part)
	if _, err := io.WriteString(body, text); err != nil {
		return err
	}
	return body.Close()
}
