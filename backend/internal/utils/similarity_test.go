package utils

import (
	"math"
	"testing"
)

func TestLevenshteinDistance(t *testing.T) {
	tests := []struct {
		s1       string
		s2       string
		expected int
	}{
		{"", "", 0},
		{"a", "", 1},
		{"", "a", 1},
		{"kitten", "sitting", 3},
		{"saturday", "sunday", 3},
		{"book", "back", 2},
		{"john", "jon", 1},
		{"john doe", "jon doe", 1},
		{"", "hello", 5},
		{"hello", "hello", 0},
		// Unicode tests
		{"你好", "您好", 1},
		{"café", "cafe", 1},
	}

	for _, test := range tests {
		result := LevenshteinDistance(test.s1, test.s2)
		if result != test.expected {
			t.Errorf("LevenshteinDistance(%q, %q) = %d, expected %d", test.s1, test.s2, result, test.expected)
		}
	}
}

func TestJaroWinklerSimilarity(t *testing.T) {
	tests := []struct {
		s1        string
		s2        string
		expected  float64
		tolerance float64
	}{
		{"", "", 1.0, 0.001},
		{"a", "", 0.0, 0.001},
		{"hello", "hello", 1.0, 0.001},
		{"john", "jon", 0.9, 0.1},
		{"martha", "marhta", 0.96, 0.05},
		{"dwayne", "duane", 0.84, 0.05},
		{"", "test", 0.0, 0.001},
	}

	for _, test := range tests {
		result := JaroWinklerSimilarity(test.s1, test.s2)
		if math.Abs(result-test.expected) > test.tolerance {
			t.Errorf("JaroWinklerSimilarity(%q, %q) = %f, expected %f (tolerance %f)",
				test.s1, test.s2, result, test.expected, test.tolerance)
		}
	}
}

func TestNormalizePhone(t *testing.T) {
	tests := []struct {
		input    string
		expected string
	}{
		{"", ""},
		{"+92 300 1234567", "923001234567"},
		{"03001234567", "923001234567"},    // Pakistani local to international
		{"+1 (555) 123-4567", "15551234567"}, // US number
		{"555-123-4567", "15551234567"},    // US 10-digit gets 1 prefix
		{"+44 20 7946 0958", "442079460958"}, // UK with trunk 0 removed
		{"abc123def456", "123456"},
		{"07123456789", "447123456789"},    // UK mobile local to international
	}

	for _, test := range tests {
		result := NormalizePhone(test.input)
		if result != test.expected {
			t.Errorf("NormalizePhone(%q) = %q, expected %q", test.input, result, test.expected)
		}
	}
}

func TestNormalizeEmail(t *testing.T) {
	tests := []struct {
		input    string
		expected string
	}{
		{"", ""},
		{"John.Doe@Email.COM", "john.doe@email.com"}, // Non-gmail keeps dots
		{"  John.Doe@GMAIL.COM  ", "johndoe@gmail.com"}, // Gmail removes dots
		{"test@gamil.com", "test@gmail.com"},
		{"test@gmial.com", "test@gmail.com"},
		{"test@yaho.com", "test@yahoo.com"},
		{"test@hotmial.com", "test@hotmail.com"},
		{"test@outlok.com", "test@outlook.com"},
		{"user.name+tag@example.com", "user.name+tag@example.com"},
	}

	for _, test := range tests {
		result := NormalizeEmail(test.input)
		if result != test.expected {
			t.Errorf("NormalizeEmail(%q) = %q, expected %q", test.input, result, test.expected)
		}
	}
}

func TestNormalizeName(t *testing.T) {
	tests := []struct {
		input    string
		expected string
	}{
		{"", ""},
		{"John Doe", "john doe"},
		{"  John   Doe  ", "john doe"},
		{"JOHN DOE", "john doe"},
		{"John-Doe", "johndoe"},
		{"Mr. John Doe", "mr john doe"},
		{"  ", ""},
	}

	for _, test := range tests {
		result := NormalizeName(test.input)
		if result != test.expected {
			t.Errorf("NormalizeName(%q) = %q, expected %q", test.input, result, test.expected)
		}
	}
}

func TestNameSimilarity(t *testing.T) {
	tests := []struct {
		name1    string
		name2    string
		minScore float64
	}{
		{"John Doe", "John Doe", 1.0},
		{"John Doe", "Jon Doe", 0.85},
		{"John Doe", "Jane Doe", 0.7},
		{"John", "Jon", 0.9},
		{"", "", 1.0},
		{"John", "", 0.0},
		{"Muhammad Ali", "Mohammad Ali", 0.9},
		{"Robert Smith", "Bob Smith", 0.6}, // Bob is nickname for Robert
	}

	for _, test := range tests {
		result := NameSimilarity(test.name1, test.name2)
		if result < test.minScore {
			t.Errorf("NameSimilarity(%q, %q) = %f, expected >= %f",
				test.name1, test.name2, result, test.minScore)
		}
	}
}

func TestPhoneSimilarity(t *testing.T) {
	tests := []struct {
		phone1   string
		phone2   string
		minScore float64
	}{
		{"+92 300 1234567", "03001234567", 1.0},            // Same number, different formats
		{"+92 300 1234567", "+92 300 1234568", 0.9},        // One digit different
		{"03001234567", "03001234567", 1.0},
		{"555-123-4567", "5551234567", 1.0},                // US format variations
		{"", "", 1.0},
		{"555-123-4567", "", 0.0},
	}

	for _, test := range tests {
		result := PhoneSimilarity(test.phone1, test.phone2)
		if result < test.minScore {
			t.Errorf("PhoneSimilarity(%q, %q) = %f, expected >= %f",
				test.phone1, test.phone2, result, test.minScore)
		}
	}
}

func TestEmailSimilarity(t *testing.T) {
	tests := []struct {
		email1   string
		email2   string
		minScore float64
	}{
		{"john.doe@email.com", "john.doe@email.com", 1.0},
		{"John.Doe@Email.COM", "john.doe@email.com", 1.0},  // Normalized
		{"john.doe@gamil.com", "john.doe@gmail.com", 0.95}, // Common typo
		{"jon.doe@email.com", "john.doe@email.com", 0.85},
		{"", "", 1.0},
		{"test@example.com", "", 0.0},
	}

	for _, test := range tests {
		result := EmailSimilarity(test.email1, test.email2)
		if result < test.minScore {
			t.Errorf("EmailSimilarity(%q, %q) = %f, expected >= %f",
				test.email1, test.email2, result, test.minScore)
		}
	}
}
