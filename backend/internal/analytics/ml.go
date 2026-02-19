package analytics

import (
	"math"
	"sort"
)

// LinearRegression performs simple linear regression on time series data
// Returns slope (m) and intercept (b) for the equation y = mx + b
type LinearRegression struct {
	Slope     float64
	Intercept float64
}

// Fit calculates the linear regression coefficients from data points
// x is the independent variable (e.g., day index), y is the dependent variable (e.g., enrollment count)
func (lr *LinearRegression) Fit(x, y []float64) {
	if len(x) == 0 || len(x) != len(y) {
		return
	}

	n := float64(len(x))
	var sumX, sumY, sumXY, sumX2 float64

	for i := 0; i < len(x); i++ {
		sumX += x[i]
		sumY += y[i]
		sumXY += x[i] * y[i]
		sumX2 += x[i] * x[i]
	}

	denominator := n*sumX2 - sumX*sumX
	if denominator == 0 {
		lr.Slope = 0
		lr.Intercept = sumY / n
		return
	}

	lr.Slope = (n*sumXY - sumX*sumY) / denominator
	lr.Intercept = (sumY - lr.Slope*sumX) / n
}

// Predict returns the predicted y value for a given x
func (lr *LinearRegression) Predict(x float64) float64 {
	return lr.Slope*x + lr.Intercept
}

// MovingAverage calculates the simple moving average of a time series
func MovingAverage(data []float64, window int) []float64 {
	if window <= 0 || len(data) == 0 {
		return data
	}

	result := make([]float64, len(data))
	for i := 0; i < len(data); i++ {
		start := i - window + 1
		if start < 0 {
			start = 0
		}

		var sum float64
		count := 0
		for j := start; j <= i; j++ {
			sum += data[j]
			count++
		}
		result[i] = sum / float64(count)
	}
	return result
}

// ExponentialMovingAverage calculates EMA with given smoothing factor
func ExponentialMovingAverage(data []float64, alpha float64) []float64 {
	if len(data) == 0 || alpha <= 0 || alpha > 1 {
		return data
	}

	result := make([]float64, len(data))
	result[0] = data[0]

	for i := 1; i < len(data); i++ {
		result[i] = alpha*data[i] + (1-alpha)*result[i-1]
	}
	return result
}

// ConfidenceInterval represents a statistical confidence range
type ConfidenceInterval struct {
	Lower float64
	Upper float64
}

// CalculateConfidenceInterval calculates the confidence interval for predictions
// zScore: 1.96 for 95% confidence, 2.576 for 99% confidence
func CalculateConfidenceInterval(predictions, actuals []float64, zScore float64) ConfidenceInterval {
	if len(predictions) == 0 || len(predictions) != len(actuals) {
		return ConfidenceInterval{}
	}

	// Calculate standard error
	var sumSquaredError float64
	for i := 0; i < len(predictions); i++ {
		error := actuals[i] - predictions[i]
		sumSquaredError += error * error
	}

	mse := sumSquaredError / float64(len(predictions))
	stdError := math.Sqrt(mse)

	return ConfidenceInterval{
		Lower: -zScore * stdError,
		Upper: zScore * stdError,
	}
}

// StandardDeviation calculates the standard deviation of a dataset
func StandardDeviation(data []float64) float64 {
	if len(data) == 0 {
		return 0
	}

	mean := Mean(data)
	var sumSquaredDiff float64
	for _, v := range data {
		diff := v - mean
		sumSquaredDiff += diff * diff
	}

	return math.Sqrt(sumSquaredDiff / float64(len(data)))
}

// Mean calculates the arithmetic mean of a dataset
func Mean(data []float64) float64 {
	if len(data) == 0 {
		return 0
	}

	var sum float64
	for _, v := range data {
		sum += v
	}
	return sum / float64(len(data))
}

// SeasonalDecompose decomposes time series into trend, seasonal, and residual components
// Uses simple averaging by season period
type SeasonalDecompose struct {
	Trend     []float64
	Seasonal  []float64
	Residual  []float64
	Period    int
}

// Decompose performs seasonal decomposition on time series data
func (sd *SeasonalDecompose) Decompose(data []float64, period int) {
	if period <= 0 || len(data) < period*2 {
		sd.Trend = data
		sd.Seasonal = make([]float64, len(data))
		sd.Residual = make([]float64, len(data))
		sd.Period = period
		return
	}

	sd.Period = period
	n := len(data)

	// Calculate trend using centered moving average
	sd.Trend = make([]float64, n)
	halfPeriod := period / 2

	for i := halfPeriod; i < n-halfPeriod; i++ {
		var sum float64
		for j := i - halfPeriod; j <= i+halfPeriod; j++ {
			if j >= 0 && j < n {
				sum += data[j]
			}
		}
		sd.Trend[i] = sum / float64(period)
	}

	// Calculate seasonal component
	seasonalAverages := make([]float64, period)
	seasonalCounts := make([]int, period)

	for i := 0; i < n; i++ {
		if sd.Trend[i] != 0 {
			season := i % period
			seasonalAverages[season] += data[i] - sd.Trend[i]
			seasonalCounts[season]++
		}
	}

	for i := 0; i < period; i++ {
		if seasonalCounts[i] > 0 {
			seasonalAverages[i] /= float64(seasonalCounts[i])
		}
	}

	// Normalize seasonal component to have zero mean
	seasonalMean := Mean(seasonalAverages)
	for i := range seasonalAverages {
		seasonalAverages[i] -= seasonalMean
	}

	// Apply seasonal component
	sd.Seasonal = make([]float64, n)
	for i := 0; i < n; i++ {
		sd.Seasonal[i] = seasonalAverages[i%period]
	}

	// Calculate residual
	sd.Residual = make([]float64, n)
	for i := 0; i < n; i++ {
		if sd.Trend[i] != 0 {
			sd.Residual[i] = data[i] - sd.Trend[i] - sd.Seasonal[i]
		}
	}
}

// TrendDirection represents the direction of a trend
type TrendDirection string

const (
	TrendUp     TrendDirection = "up"
	TrendDown   TrendDirection = "down"
	TrendStable TrendDirection = "stable"
)

// AnalyzeTrend determines the trend direction based on slope and threshold
func AnalyzeTrend(slope float64, threshold float64) TrendDirection {
	if slope > threshold {
		return TrendUp
	} else if slope < -threshold {
		return TrendDown
	}
	return TrendStable
}

// CalculateRSquared calculates the coefficient of determination (R²)
func CalculateRSquared(actuals, predictions []float64) float64 {
	if len(actuals) == 0 || len(actuals) != len(predictions) {
		return 0
	}

	meanActual := Mean(actuals)
	var ssTotal, ssResidual float64

	for i := 0; i < len(actuals); i++ {
		diffActual := actuals[i] - meanActual
		ssTotal += diffActual * diffActual

		diffResidual := actuals[i] - predictions[i]
		ssResidual += diffResidual * diffResidual
	}

	if ssTotal == 0 {
		return 0
	}

	return 1 - (ssResidual / ssTotal)
}

// Percentile calculates the kth percentile of a dataset
func Percentile(data []float64, k float64) float64 {
	if len(data) == 0 || k < 0 || k > 100 {
		return 0
	}

	sorted := make([]float64, len(data))
	copy(sorted, data)
	sort.Float64s(sorted)

	index := (k / 100.0) * float64(len(sorted)-1)
	lower := int(math.Floor(index))
	upper := int(math.Ceil(index))

	if lower == upper {
		return sorted[lower]
	}

	fraction := index - float64(lower)
	return sorted[lower] + fraction*(sorted[upper]-sorted[lower])
}

// Normalize performs min-max normalization on a dataset
func Normalize(data []float64) ([]float64, float64, float64) {
	if len(data) == 0 {
		return data, 0, 0
	}

	min, max := data[0], data[0]
	for _, v := range data {
		if v < min {
			min = v
		}
		if v > max {
			max = v
		}
	}

	range_val := max - min
	if range_val == 0 {
		return make([]float64, len(data)), min, max
	}

	normalized := make([]float64, len(data))
	for i, v := range data {
		normalized[i] = (v - min) / range_val
	}

	return normalized, min, max
}
