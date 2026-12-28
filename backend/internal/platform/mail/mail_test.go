package mail

import (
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
