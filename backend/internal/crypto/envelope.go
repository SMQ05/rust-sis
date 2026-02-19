package crypto

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"encoding/base64"
	"io"

	"golang.org/x/crypto/argon2"
)

type EnvelopeCipher struct {
	masterKey []byte // From AWS KMS / HashiCorp Vault / Env Var
}

// NewEnvelopeCipher creates a new cipher with the given master key
func NewEnvelopeCipher(masterKey string) *EnvelopeCipher {
	return &EnvelopeCipher{
		masterKey: []byte(masterKey),
	}
}

// Encrypt API key before storing in DB
// Returns: base64(encryptedDEK || ciphertext)
func (ec *EnvelopeCipher) Encrypt(plaintext string, tenantID string) (string, error) {
	// 1. Generate Data Encryption Key (DEK)
	dek := make([]byte, 32) // AES-256
	if _, err := io.ReadFull(rand.Reader, dek); err != nil {
		return "", err
	}

	// 2. Encrypt the plaintext using the DEK (AES-GCM)
	block, err := aes.NewCipher(dek)
	if err != nil {
		return "", err
	}

	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}

	nonce := make([]byte, gcm.NonceSize())
	if _, err = io.ReadFull(rand.Reader, nonce); err != nil {
		return "", err
	}

	ciphertext := gcm.Seal(nonce, nonce, []byte(plaintext), nil)

	// 3. Encrypt the DEK using Key Encryption Key (KEK) derived from Master Key + Tenant Context
	kek := ec.deriveKey(tenantID)
	encryptedDek, err := ec.encryptDEK(dek, kek)
	if err != nil {
		return "", err
	}

	// 4. Combine: encryptedDEK length (1 byte) + encryptedDEK + ciphertext
	// We need to know where DEK ends. Since we use AES-GCM for DEK too, it will have overhead check.
	// Simple format: [LenEncDEK 1 byte][EncryptedDEK][Ciphertext]

	// Actually, let's just append. The DEK encryption is also AES-GCM, so standard overhead.
	// But to simplify parsing:
	// Format: base64( len(encryptedDEK)[1 byte] || encryptedDEK || ciphertext )

	finalPayload := append([]byte{byte(len(encryptedDek))}, encryptedDek...)
	finalPayload = append(finalPayload, ciphertext...)

	return base64.StdEncoding.EncodeToString(finalPayload), nil
}

// Decrypt retrieves the original API key
func (ec *EnvelopeCipher) Decrypt(encoded string, tenantID string) (string, error) {
	data, err := base64.StdEncoding.DecodeString(encoded)
	if err != nil {
		return "", err
	}

	if len(data) < 1 {
		return "", io.ErrUnexpectedEOF
	}

	dekLen := int(data[0])
	if len(data) < 1+dekLen {
		return "", io.ErrUnexpectedEOF
	}

	encryptedDek := data[1 : 1+dekLen]
	ciphertext := data[1+dekLen:]

	// 1. Derive KEK
	kek := ec.deriveKey(tenantID)

	// 2. Decrypt DEK
	dek, err := ec.decryptDEK(encryptedDek, kek)
	if err != nil {
		return "", err
	}

	// 3. Decrypt Payload
	block, err := aes.NewCipher(dek)
	if err != nil {
		return "", err
	}

	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}

	if len(ciphertext) < gcm.NonceSize() {
		return "", io.ErrUnexpectedEOF
	}

	nonce, ciphertext := ciphertext[:gcm.NonceSize()], ciphertext[gcm.NonceSize():]
	plaintext, err := gcm.Open(nil, nonce, ciphertext, nil)
	if err != nil {
		return "", err
	}

	return string(plaintext), nil
}

func (ec *EnvelopeCipher) deriveKey(tenantID string) []byte {
	// Argon2 for key derivation from master + tenant context
	// In production, salt should be random and stored, but for "context" based derivation where we don't store a separate salt per KEK,
	// we use a deterministic salt mixed with tenant ID or just the Master Key as password and TenantID as salt.
	// Here we use a static salt + tenantID approach for the "Key Derivation" context.
	// Note: Ideally, KEKs are rotated and managed by KMS.
	salt := []byte("sis-platform-salt-v1-" + tenantID)
	return argon2.IDKey(ec.masterKey, salt, 1, 64*1024, 4, 32)
}

func (ec *EnvelopeCipher) encryptDEK(dek []byte, kek []byte) ([]byte, error) {
	block, err := aes.NewCipher(kek)
	if err != nil {
		return nil, err
	}

	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return nil, err
	}

	nonce := make([]byte, gcm.NonceSize())
	if _, err = io.ReadFull(rand.Reader, nonce); err != nil {
		return nil, err
	}

	return gcm.Seal(nonce, nonce, dek, nil), nil
}

func (ec *EnvelopeCipher) decryptDEK(encryptedDek []byte, kek []byte) ([]byte, error) {
	block, err := aes.NewCipher(kek)
	if err != nil {
		return nil, err
	}

	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return nil, err
	}

	if len(encryptedDek) < gcm.NonceSize() {
		return nil, io.ErrUnexpectedEOF
	}

	nonce, ciphertext := encryptedDek[:gcm.NonceSize()], encryptedDek[gcm.NonceSize():]
	return gcm.Open(nil, nonce, ciphertext, nil)
}
