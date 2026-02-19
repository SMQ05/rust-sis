package utils

import (
	"regexp"
	"strings"
	"unicode"
	"unicode/utf8"
)

// LevenshteinDistance calculates the minimum number of single-character edits
// (insertions, deletions, or substitutions) required to change one string into the other.
// This is an optimized implementation using O(min(n,m)) space.
func LevenshteinDistance(s1, s2 string) int {
	// Convert to rune slices for Unicode support
	runes1 := []rune(s1)
	runes2 := []rune(s2)

	len1 := len(runes1)
	len2 := len(runes2)

	// Ensure runes1 is the shorter string for space optimization
	if len1 > len2 {
		return LevenshteinDistance(s2, s1)
	}

	// Handle edge cases
	if len1 == 0 {
		return len2
	}
	if len2 == 0 {
		return len1
	}

	// Use two rows instead of full matrix for space optimization
	previousRow := make([]int, len1+1)
	currentRow := make([]int, len1+1)

	// Initialize the previous row
	for i := 0; i <= len1; i++ {
		previousRow[i] = i
	}

	// Fill the matrix
	for j := 1; j <= len2; j++ {
		currentRow[0] = j

		for i := 1; i <= len1; i++ {
			cost := 0
			if runes1[i-1] != runes2[j-1] {
				cost = 1
			}

			deletion := previousRow[i] + 1
			insertion := currentRow[i-1] + 1
			substitution := previousRow[i-1] + cost

			currentRow[i] = min(deletion, min(insertion, substitution))
		}

		// Swap rows
		previousRow, currentRow = currentRow, previousRow
	}

	return previousRow[len1]
}

// JaroSimilarity calculates the Jaro similarity between two strings.
// Returns a value between 0 and 1, where 1 means identical strings.
func JaroSimilarity(s1, s2 string) float64 {
	// Convert to rune slices for Unicode support
	runes1 := []rune(s1)
	runes2 := []rune(s2)

	len1 := len(runes1)
	len2 := len(runes2)

	// If both strings are empty, they are identical
	if len1 == 0 && len2 == 0 {
		return 1.0
	}

	// If one string is empty, they are completely different
	if len1 == 0 || len2 == 0 {
		return 0.0
	}

	// Match window size
	matchWindow := max(len1, len2)/2 - 1
	if matchWindow < 0 {
		matchWindow = 0
	}

	// Track matched characters
	matched1 := make([]bool, len1)
	matched2 := make([]bool, len2)

	matchCount := 0

	// Find matching characters
	for i := 0; i < len1; i++ {
		start := max(0, i-matchWindow)
		end := min(i+matchWindow+1, len2)

		for j := start; j < end; j++ {
			if matched2[j] || runes1[i] != runes2[j] {
				continue
			}
			matched1[i] = true
			matched2[j] = true
			matchCount++
			break
		}
	}

	// If no matches found, return 0
	if matchCount == 0 {
		return 0.0
	}

	// Count transpositions
	transpositions := 0
	k := 0
	for i := 0; i < len1; i++ {
		if !matched1[i] {
			continue
		}
		for !matched2[k] {
			k++
		}
		if runes1[i] != runes2[k] {
			transpositions++
		}
		k++
	}

	// Calculate Jaro similarity
	m := float64(matchCount)
	t := float64(transpositions) / 2.0

	return (m/float64(len1) + m/float64(len2) + (m-t)/m) / 3.0
}

// JaroWinklerSimilarity calculates the Jaro-Winkler similarity between two strings.
// It adds a prefix scaling to the Jaro similarity, giving more weight to strings
// that match from the beginning.
// Returns a value between 0 and 1.
func JaroWinklerSimilarity(s1, s2 string) float64 {
	jaro := JaroSimilarity(s1, s2)

	// Find length of common prefix (max 4 characters)
	prefixLen := 0
	runes1 := []rune(s1)
	runes2 := []rune(s2)
	minLen := min(len(runes1), len(runes2))

	for i := 0; i < minLen && i < 4; i++ {
		if runes1[i] == runes2[i] {
			prefixLen++
		} else {
			break
		}
	}

	// Scaling factor (0.1 is the standard Winkler scaling factor)
	scalingFactor := 0.1

	// Boost the Jaro similarity with the prefix bonus
	return jaro + float64(prefixLen)*scalingFactor*(1.0-jaro)
}

// NormalizePhone normalizes a phone number by removing non-digit characters
// and standardizing country code formats.
func NormalizePhone(phone string) string {
	if phone == "" {
		return ""
	}

	// Remove all non-digit characters
	re := regexp.MustCompile(`\D`)
	digits := re.ReplaceAllString(phone, "")

	// Handle common phone number formats in priority order

	// Pakistani format: 03XXXXXXXX (11 digits starting with 03)
	// Convert to international: 923XXXXXXXX
	if len(digits) == 11 && strings.HasPrefix(digits, "03") {
		return "92" + digits[1:]
	}

	// Pakistani format without leading 0: 3XXXXXXXX (10 digits starting with 3)
	if len(digits) == 10 && strings.HasPrefix(digits, "3") {
		return "92" + digits
	}

	// UK format: 07XXXXXXXXX (11 digits starting with 07)
	if len(digits) == 11 && strings.HasPrefix(digits, "07") {
		return "44" + digits[1:]
	}

	// UK format without leading 0: 7XXXXXXXXX (10 digits starting with 7)
	if len(digits) == 10 && strings.HasPrefix(digits, "7") {
		return "44" + digits
	}

	// If already has country code (12+ digits starting with country code), return as is
	if len(digits) >= 11 && !strings.HasPrefix(digits, "0") {
		return digits
	}

	// Generic: if starts with 0, remove the leading 0
	if strings.HasPrefix(digits, "0") {
		digits = digits[1:]
	}

	// US/Canada: 10 digits without country code, add 1
	if len(digits) == 10 {
		// Check if it looks like a US number (starts with 2-9)
		firstDigit := digits[0]
		if firstDigit >= '2' && firstDigit <= '9' {
			return "1" + digits
		}
	}

	return digits
}

// Common email domain typos and their corrections
var emailDomainTypos = map[string]string{
	"gamil.com":   "gmail.com",
	"gmial.com":   "gmail.com",
	"gmai.com":    "gmail.com",
	"gmail.co":    "gmail.com",
	"gmail.con":   "gmail.com",
	"yaho.com":    "yahoo.com",
	"yahoo.co":    "yahoo.com",
	"hotmial.com": "hotmail.com",
	"hotmail.co":  "hotmail.com",
	"outlok.com":  "outlook.com",
	"outlook.co":  "outlook.com",
}

// NormalizeEmail normalizes an email address by:
// - Converting to lowercase
// - Trimming whitespace
// - Fixing common domain typos
func NormalizeEmail(email string) string {
	if email == "" {
		return ""
	}

	// Convert to lowercase and trim whitespace
	email = strings.ToLower(strings.TrimSpace(email))

	// Split into local part and domain
	parts := strings.Split(email, "@")
	if len(parts) != 2 {
		return email // Invalid email format, return as is
	}

	localPart := parts[0]
	domain := parts[1]

	// Remove dots from Gmail local part (gmail ignores dots)
	if domain == "gmail.com" {
		localPart = strings.ReplaceAll(localPart, ".", "")
	}

	// Fix common domain typos
	if correctedDomain, found := emailDomainTypos[domain]; found {
		domain = correctedDomain
	}

	return localPart + "@" + domain
}

// NormalizeName normalizes a name for comparison by:
// - Converting to lowercase
// - Removing extra whitespace
// - Removing special characters
// - Standardizing common abbreviations
func NormalizeName(name string) string {
	if name == "" {
		return ""
	}

	// Convert to lowercase and trim
	name = strings.ToLower(strings.TrimSpace(name))

	// Replace multiple spaces with single space
	re := regexp.MustCompile(`\s+`)
	name = re.ReplaceAllString(name, " ")

	// Remove special characters but keep letters, numbers, and spaces
	var result strings.Builder
	for _, r := range name {
		if unicode.IsLetter(r) || unicode.IsNumber(r) || unicode.IsSpace(r) {
			result.WriteRune(r)
		}
	}

	return result.String()
}

// NameSimilarity calculates a similarity score between two names.
// It uses Jaro-Winkler for short names and a combination of techniques for longer names.
// Returns a value between 0 and 1.
func NameSimilarity(name1, name2 string) float64 {
	n1 := NormalizeName(name1)
	n2 := NormalizeName(name2)

	if n1 == "" && n2 == "" {
		return 1.0 // Both empty = identical
	}
	if n1 == "" || n2 == "" {
		return 0.0 // One empty = completely different
	}

	// If exact match after normalization
	if n1 == n2 {
		return 1.0
	}

	// Split into parts (first name, last name, etc.)
	parts1 := strings.Fields(n1)
	parts2 := strings.Fields(n2)

	// For single-word names, use Jaro-Winkler
	if len(parts1) == 1 && len(parts2) == 1 {
		return JaroWinklerSimilarity(parts1[0], parts2[0])
	}

	// For multi-part names, calculate weighted average of similarities
	// between corresponding parts
	totalWeight := 0.0
	weightedSum := 0.0

	// Compare each part
	maxParts := max(len(parts1), len(parts2))
	for i := 0; i < maxParts; i++ {
		var p1, p2 string
		if i < len(parts1) {
			p1 = parts1[i]
		}
		if i < len(parts2) {
			p2 = parts2[i]
		}

		// Last part (last name) gets higher weight
		weight := 1.0
		if i == len(parts1)-1 && i == len(parts2)-1 {
			weight = 1.5 // Last names match
		}

		sim := JaroWinklerSimilarity(p1, p2)
		weightedSum += sim * weight
		totalWeight += weight
	}

	if totalWeight == 0 {
		return 0.0
	}

	return weightedSum / totalWeight
}

// PhoneSimilarity calculates similarity between two phone numbers.
// Returns a value between 0 and 1.
func PhoneSimilarity(phone1, phone2 string) float64 {
	n1 := NormalizePhone(phone1)
	n2 := NormalizePhone(phone2)

	if n1 == "" && n2 == "" {
		return 1.0
	}
	if n1 == "" || n2 == "" {
		return 0.0
	}

	// Exact match
	if n1 == n2 {
		return 1.0
	}

	// If one contains the other (partial match)
	if strings.Contains(n1, n2) || strings.Contains(n2, n1) {
		// Calculate based on length ratio
		longer := float64(max(len(n1), len(n2)))
		shorter := float64(min(len(n1), len(n2)))
		return 0.8 + 0.2*(shorter/longer)
	}

	// Use Levenshtein distance for fuzzy matching
	distance := LevenshteinDistance(n1, n2)
	maxLen := max(len(n1), len(n2))

	if maxLen == 0 {
		return 1.0
	}

	return 1.0 - float64(distance)/float64(maxLen)
}

// EmailSimilarity calculates similarity between two email addresses.
// Returns a value between 0 and 1.
func EmailSimilarity(email1, email2 string) float64 {
	n1 := NormalizeEmail(email1)
	n2 := NormalizeEmail(email2)

	if n1 == "" && n2 == "" {
		return 1.0
	}
	if n1 == "" || n2 == "" {
		return 0.0
	}

	// Exact match after normalization
	if n1 == n2 {
		return 1.0
	}

	// Split into local part and domain
	parts1 := strings.Split(n1, "@")
	parts2 := strings.Split(n2, "@")

	if len(parts1) != 2 || len(parts2) != 2 {
		// Invalid format, use simple similarity
		return JaroWinklerSimilarity(n1, n2)
	}

	// Calculate similarities for local part and domain separately
	localSim := JaroWinklerSimilarity(parts1[0], parts2[0])
	domainSim := JaroWinklerSimilarity(parts1[1], parts2[1])

	// Weight local part more heavily (70%) than domain (30%)
	// as domain typos are more common and less significant
	return localSim*0.7 + domainSim*0.3
}

// StringSimilarity calculates a general similarity between two strings.
// Uses Jaro-Winkler for short strings, Levenshtein-based for longer ones.
func StringSimilarity(s1, s2 string) float64 {
	// Use rune count for Unicode-aware length
	len1 := utf8.RuneCountInString(s1)
	len2 := utf8.RuneCountInString(s2)

	// For short strings, Jaro-Winkler works better
	if len1 <= 20 && len2 <= 20 {
		return JaroWinklerSimilarity(s1, s2)
	}

	// For longer strings, use normalized Levenshtein
	distance := LevenshteinDistance(s1, s2)
	maxLen := max(len1, len2)

	if maxLen == 0 {
		return 1.0
	}

	return 1.0 - float64(distance)/float64(maxLen)
}

// min returns the minimum of two integers
func min(a, b int) int {
	if a < b {
		return a
	}
	return b
}

// max returns the maximum of two integers
func max(a, b int) int {
	if a > b {
		return a
	}
	return b
}
