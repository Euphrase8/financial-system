//go:build integration

package capture_test

import (
	"bytes"
	"fmt"
	"strings"
	"testing"
	"time"

	"financial-system/backend/internal/apptest"
)

type preview struct {
	Clear bool
	Rows  []struct {
		Line        int
		Amount      int64
		OccurredAt  string `json:"occurred_at"`
		Kind        string
		CategoryID  string `json:"category_id"`
		Transaction *struct{ ID string }
	}
	Errors  []struct{ Line int }
	Closing *struct {
		Balance int64
		At      string
	}
}

func (o owner) preview(t *testing.T, text string) (p preview) {
	t.Helper()
	reply := o.Upload("/capture/import", map[string]string{"account_id": o.crdb}, []byte(text))
	if reply.Status != 200 {
		t.Fatalf("import: %d %s", reply.Status, reply.Body)
	}
	reply.Into(t, &p)
	return p
}

const statement = `Date,Details,Reference,Debit,Credit,Balance
20/12/2026,Shoppers,R1,10000,,990000
21/12/2026,Luku,R2,5000,,985000
22/12/2026,To own phone,R3,20000,,965000
23/12/2026,Refund,R4,,7000,972000
`

func TestImportAddsOnlyWhatIsMissing(t *testing.T) {
	o, _ := newOwner(t)
	first := o.entry("expense", 10_000, o.crdb, "2026-12-20T09:00:00+03:00")
	first["reference"] = "R1"
	o.Must(t, 201, "POST", "/transactions", first)
	o.Must(t, 201, "POST", "/transactions", o.entry("expense", 5_000, o.crdb, "2026-12-20T09:00:00+03:00"))
	var refund string
	var categories []struct{ ID, Name string }
	o.Must(t, 200, "GET", "/categories", nil).Into(t, &categories)
	for _, one := range categories {
		if one.Name == "Refund" {
			refund = one.ID
		}
	}
	phone := o.entry("income", 20_000, o.mpesa, "2026-12-22T09:00:00+03:00")
	phone["category_id"] = refund
	arrivedID := o.Must(t, 201, "POST", "/transactions", phone).Data["id"].(string)

	before, _ := o.balance(t, o.crdb)
	p := o.preview(t, statement)
	kinds := ""
	for _, row := range p.Rows {
		kinds += row.Kind + " "
	}
	if !p.Clear || kinds != "recorded same transfer new " || p.Rows[2].Transaction.ID != arrivedID || p.Closing == nil || p.Closing.Balance != 972_000*tzs {
		t.Fatalf("preview: %s %+v", kinds, p)
	}
	if after, _ := o.balance(t, o.crdb); after != before {
		t.Error("the preview changed a balance")
	}

	transfer := o.entry("transfer", 20_000, o.crdb, p.Rows[2].OccurredAt)
	transfer["to_account_id"], transfer["corrects"], transfer["line"], transfer["reference"] = o.mpesa, arrivedID, 4, "R3"
	delete(transfer, "source")
	income := o.entry("income", 7_000, o.crdb, p.Rows[3].OccurredAt)
	income["category_id"], income["line"], income["reference"] = refund, 5, "R4"
	closing := body{"client_id": newID(), "balance": p.Closing.Balance, "at": p.Closing.At}

	broken := body{}
	for key, value := range income {
		broken[key] = value
	}
	broken["category_id"], broken["client_id"] = newID(), newID()
	refused := o.Do("POST", "/capture/import/save", body{"account_id": o.crdb, "rows": []body{transfer, broken}, "closing": closing})
	if refused.Status < 400 || !strings.Contains(refused.Message(), "Row 5") {
		t.Fatalf("a broken row: %d %s", refused.Status, refused.Body)
	}
	if after, _ := o.balance(t, o.crdb); after != before {
		t.Error("half of an import was saved")
	}

	save := body{"account_id": o.crdb, "rows": []body{transfer, income}, "closing": closing}
	for range 2 { // the answer was lost, so it is sent again
		saved := o.Must(t, 200, "POST", "/capture/import/save", save).Data
		if saved["saved"].(float64) != 2 || saved["difference"].(float64) != 0 {
			t.Fatalf("saved: %v", saved)
		}
	}
	bank, difference := o.balance(t, o.crdb)
	mobile, _ := o.balance(t, o.mpesa)
	if bank != 972_000*tzs || mobile != 70_000*tzs || difference == nil || *difference != 0 {
		t.Errorf("bank %d, phone %d, check %v", bank, mobile, difference)
	}
	for _, row := range o.preview(t, statement).Rows {
		if row.Kind != "recorded" && row.Line != 3 {
			t.Errorf("after the import, line %d is %s", row.Line, row.Kind)
		}
	}
}

func TestImportAsksForColumns(t *testing.T) {
	o, server := newOwner(t)
	text := "Siku,Habari,Pesa\n20/12/2026,Duka,-500\n"
	if p := o.preview(t, text); p.Clear || len(p.Rows) != 0 {
		t.Fatalf("not clear: %+v", p)
	}
	columns := `{"header":0,"date":0,"details":1,"reference":-1,"debit":-1,"credit":-1,"amount":2,"balance":-1}`
	reply := o.Upload("/capture/import", map[string]string{"account_id": o.crdb, "columns": columns}, []byte(text))
	var p preview
	if reply.Into(t, &p); len(p.Rows) != 1 || p.Rows[0].Amount != -500*tzs {
		t.Errorf("chosen columns: %s", reply.Body)
	}
	for name, status := range map[string]int{"{": 400, `{"header":900}`: 422} {
		if got := o.Upload("/capture/import", map[string]string{"account_id": o.crdb, "columns": name}, []byte(text)); got.Status != status {
			t.Errorf("%s: %d", name, got.Status)
		}
	}
	other := server.User(t)
	if got := other.Upload("/capture/import", map[string]string{"account_id": o.crdb}, []byte(statement)); got.Status != 404 {
		t.Errorf("another person's account: %d", got.Status)
	}
	if got := o.Upload("/capture/import", map[string]string{"account_id": o.crdb}, bytes.Repeat([]byte("a"), 7<<20)); got.Status != 422 {
		t.Errorf("7 MB: %d %s", got.Status, got.Body)
	}
}

func TestLargeImport(t *testing.T) {
	o, _ := newOwner(t)
	var text strings.Builder
	text.WriteString("Date,Details,Reference,Debit,Credit\n")
	for i := range 5_000 {
		fmt.Fprintf(&text, "%02d/%02d/2026,Shop %d,REF%05d,%d,\n", i%28+1, i/28%11+1, i%40, i, i+1)
	}
	start := time.Now()
	p := o.preview(t, text.String())
	if len(p.Rows) != 5_000 {
		t.Fatalf("%d rows", len(p.Rows))
	}
	t.Logf("_test.go preview %s", time.Since(start))
	rows := make([]body, len(p.Rows))
	for i, row := range p.Rows {
		rows[i] = o.entry("expense", -row.Amount/tzs, o.crdb, row.OccurredAt)
		rows[i]["line"], rows[i]["reference"] = row.Line, fmt.Sprintf("REF%05d", i)
	}
	start = time.Now()
	if saved := o.Must(t, 200, "POST", "/capture/import/save", body{"account_id": o.crdb, "rows": rows}).Data; saved["saved"].(float64) != 5_000 {
		t.Errorf("saved %v", saved)
	}
	took := time.Since(start)
	t.Logf("_test.go save %s", took)
	if took > 25*time.Second && !apptest.Race {
		t.Errorf("saving took %s; the server stops at 30 seconds", took)
	}
}

var (
	photo  = append([]byte("\xFF\xD8\xFF\xE0"), bytes.Repeat([]byte{1}, 2_000)...)
	paper  = []byte("%PDF-1.7 land title")
	script = []byte("<html><script>alert(1)</script></html>")
)

func TestReceipts(t *testing.T) {
	o, server := newOwner(t)
	entry := o.Must(t, 201, "POST", "/transactions", o.entry("expense", 8_000, o.crdb, "2026-12-27T13:05:00+03:00")).Data["id"].(string)
	land := o.make(t, "/investments", body{"title": "Land", "kind": "land"})
	id := newID()
	saved := o.Upload("/attachments", map[string]string{"client_id": id, "transaction_id": entry}, photo)
	if saved.Status != 201 || saved.Data["file_name"] != "file-20261228-090000.jpg" || saved.Data["content_type"] != "image/jpeg" {
		t.Fatalf("saved: %d %s", saved.Status, saved.Body)
	}
	if again := o.Upload("/attachments", map[string]string{"client_id": id, "transaction_id": entry}, photo); again.Status != 200 {
		t.Errorf("sent twice: %d", again.Status)
	}
	if title := o.Upload("/attachments", map[string]string{"client_id": newID(), "investment_id": land}, paper); title.Status != 201 {
		t.Errorf("document: %d %s", title.Status, title.Body)
	}
	opened := o.Must(t, 200, "GET", "/attachments/"+id, nil)
	if !bytes.Equal(opened.Body, photo) || !strings.HasPrefix(opened.Header.Get("Content-Disposition"), "attachment") || opened.Header.Get("X-Content-Type-Options") != "nosniff" {
		t.Errorf("opened: %v", opened.Header)
	}

	for name, one := range map[string]struct {
		fields  map[string]string
		content []byte
		status  int
	}{
		"page":       {map[string]string{"client_id": newID(), "transaction_id": entry}, script, 422},
		"program":    {map[string]string{"client_id": newID(), "transaction_id": entry}, []byte("MZ\x90\x00"), 422},
		"6 MB":       {map[string]string{"client_id": newID(), "transaction_id": entry}, append(photo, make([]byte, 5<<20)...), 422},
		"no owner":   {map[string]string{"client_id": newID()}, photo, 422},
		"two owners": {map[string]string{"client_id": newID(), "transaction_id": entry, "investment_id": land}, photo, 422},
		"unknown":    {map[string]string{"client_id": newID(), "investment_id": newID()}, photo, 404},
	} {
		if got := o.Upload("/attachments", one.fields, one.content); got.Status != one.status {
			t.Errorf("%s: %d, want %d: %s", name, got.Status, one.status, got.Body)
		}
	}

	other := server.User(t)
	other.Must(t, 404, "GET", "/attachments/"+id, nil)
	other.Must(t, 404, "DELETE", "/attachments/"+id, nil)
	if got := other.Upload("/attachments", map[string]string{"client_id": newID(), "transaction_id": entry}, photo); got.Status != 404 {
		t.Errorf("another person's entry: %d", got.Status)
	}
	server.Client().Must(t, 401, "GET", "/attachments/"+id, nil)

	// A corrected entry keeps its receipt.
	fixed := o.Must(t, 200, "PUT", "/transactions/"+entry, o.entry("expense", 9_000, o.crdb, "2026-12-27T13:05:00+03:00")).Data["id"].(string)
	var list []struct{ ID string }
	o.Must(t, 200, "GET", "/attachments?transaction_id="+fixed, nil).Into(t, &list)
	if len(list) != 1 || list[0].ID != id {
		t.Errorf("after a correction: %+v", list)
	}
	o.Must(t, 204, "DELETE", "/attachments/"+id, nil)
	o.Must(t, 404, "GET", "/attachments/"+id, nil)
}
