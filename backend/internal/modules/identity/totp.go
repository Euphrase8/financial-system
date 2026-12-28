package identity

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha1" //nolint:gosec // RFC 6238, and every authenticator app, uses SHA-1 inside an HMAC
	"crypto/subtle"
	"encoding/base32"
	"encoding/binary"
	"errors"
	"fmt"
	"net/url"
	"time"
)

const codePeriod = 30 // seconds

var base32Text = base32.StdEncoding.WithPadding(base32.NoPadding)

func newSecret() []byte {
	secret := make([]byte, 20)
	_, _ = rand.Read(secret) // never fails; the runtime stops the process instead
	return secret
}

// codeAt is the code that an authenticator app shows during one period.
func codeAt(secret []byte, counter int64) string {
	var message [8]byte
	binary.BigEndian.PutUint64(message[:], uint64(counter)) //nolint:gosec // never negative
	mac := hmac.New(sha1.New, secret)
	mac.Write(message[:])
	sum := mac.Sum(nil)
	offset := sum[len(sum)-1] & 0x0f
	number := binary.BigEndian.Uint32(sum[offset:]) & 0x7fffffff
	return fmt.Sprintf("%06d", number%1_000_000)
}

// matchCode accepts the current code, and one before or after for clocks that differ.
func matchCode(secret []byte, code string, now time.Time) (counter int64, ok bool) {
	current := now.Unix() / codePeriod
	for _, at := range []int64{current, current - 1, current + 1} {
		if subtle.ConstantTimeCompare([]byte(codeAt(secret, at)), []byte(code)) == 1 {
			return at, true
		}
	}
	return 0, false
}

func authenticatorLink(product, email string, secret []byte) string {
	query := url.Values{"secret": {base32Text.EncodeToString(secret)}, "issuer": {product}}
	return "otpauth://totp/" + url.PathEscape(product+":"+email) + "?" + query.Encode()
}

// vault encrypts the secrets that must be read again. The database alone does not give them away.
type vault struct{ box cipher.AEAD }

func newVault(key []byte) (*vault, error) {
	block, err := aes.NewCipher(key)
	if err != nil {
		return nil, fmt.Errorf("secret key: %w", err)
	}
	box, err := cipher.NewGCM(block)
	if err != nil {
		return nil, fmt.Errorf("secret key: %w", err)
	}
	return &vault{box}, nil
}

// seal ties the secret to its owner, so a copied row does not work for another person.
func (v *vault) seal(secret []byte, owner string) []byte {
	nonce := make([]byte, v.box.NonceSize())
	_, _ = rand.Read(nonce)
	return v.box.Seal(nonce, nonce, secret, []byte(owner))
}

func (v *vault) open(sealed []byte, owner string) ([]byte, error) {
	size := v.box.NonceSize()
	if len(sealed) < size {
		return nil, errors.New("identity: stored secret is too short")
	}
	secret, err := v.box.Open(nil, sealed[:size], sealed[size:], []byte(owner))
	if err != nil {
		return nil, errors.New("identity: stored secret cannot be opened with this SECRET_KEY")
	}
	return secret, nil
}
