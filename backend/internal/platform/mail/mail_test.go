package mail

import (
	"bytes"
	"encoding/base64"
	"errors"
	"io"
	"mime"
	"mime/multipart"
	"net/mail"
	"strings"
	"testing"
)

func TestCompose(t *testing.T) {
	content, err := compose("App <no-reply@example.com>", Message{To: "asha@example.com", Subject: "Weka nenosiri jipya", Text: "Fungua:\nhttps://example.com/#token=a=b"})
	if err != nil || !strings.Contains(string(content), "To: <asha@example.com>\r\n") || !strings.Contains(string(content), "token=3Da=3Db") {
		t.Errorf("%v\n%s", err, content)
	}
	for _, bad := range []Message{{To: "asha@example.com\r\nBcc: other@example.com"}, {To: "asha@example.com", Subject: "a\r\nBcc: other@example.com"}, {To: "nobody"}} {
		if _, err := compose("no-reply@example.com", bad); err == nil {
			t.Errorf("accepted %q", bad)
		}
	}
}

func TestMessageCarriesTheLogo(t *testing.T) {
	const link = "https://example.com/auth/reset-password#token=a_b-c"
	content, err := compose("App <no-reply@example.com>", Message{To: "asha@example.com", Subject: "Hello", Text: "Open <this>:\n\n" + link + "\n\nBye."})
	if err != nil {
		t.Fatal(err)
	}
	message, err := mail.ReadMessage(bytes.NewReader(content))
	if err != nil {
		t.Fatal(err)
	}
	parts := map[string]string{}
	var walk func(kind string, body io.Reader)
	walk = func(kind string, body io.Reader) {
		name, settings, err := mime.ParseMediaType(kind)
		if err != nil {
			t.Fatal(err)
		}
		if !strings.HasPrefix(name, "multipart/") {
			text, err := io.ReadAll(body)
			if err != nil {
				t.Fatal(err)
			}
			parts[name] = string(text)
			return
		}
		for reader := multipart.NewReader(body, settings["boundary"]); ; {
			part, err := reader.NextPart() // decodes quoted-printable
			if errors.Is(err, io.EOF) {
				return
			}
			if err != nil {
				t.Fatal(err)
			}
			walk(part.Header.Get("Content-Type"), part)
		}
	}
	walk(message.Header.Get("Content-Type"), message.Body)
	if !strings.Contains(parts["text/plain"], link) {
		t.Errorf("plain text: %q", parts["text/plain"])
	}
	if page := parts["text/html"]; !strings.Contains(page, `href="`+link+`"`) || !strings.Contains(page, "Open &lt;this&gt;:") || !strings.Contains(page, "cid:mark@mail") {
		t.Errorf("page: %s", page)
	}
	picture, err := base64.StdEncoding.DecodeString(strings.ReplaceAll(parts["image/png"], "\r\n", ""))
	if err != nil || !bytes.Equal(picture, mark) {
		t.Errorf("logo is damaged: %v", err)
	}
}
