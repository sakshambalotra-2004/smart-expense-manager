/**
 * mlService.js
 * Machine Learning Service for expense forecasting and smart categorization
 */

/**
 * Predicts next month's expenses based on historical data.
 * Uses a weighted moving average giving more weight to recent months.
 *
 * @param {Array} expenses - Array of expense objects { amount, date, category }
 * @returns {Object} - Forecast by category and total
 */
export const forecastExpenses = (expenses) => {
  if (!expenses || expenses.length === 0) {
    return { total: 0, byCategory: {}, message: "Not enough data to forecast." };
  }

  // Group expenses by month and category
  const monthlyData = {};

  expenses.forEach((expense) => {
    const date = new Date(expense.date);
    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    const category = expense.category || "Uncategorized";

    if (!monthlyData[monthKey]) monthlyData[monthKey] = {};
    if (!monthlyData[monthKey][category]) monthlyData[monthKey][category] = 0;

    monthlyData[monthKey][category] += expense.amount;
  });

  const sortedMonths = Object.keys(monthlyData).sort();

  // Need at least 2 months for a meaningful forecast
  if (sortedMonths.length < 2) {
    return {
      total: 0,
      byCategory: {},
      message: "Need at least 2 months of data to forecast.",
    };
  }

  // Weighted moving average: more recent months get higher weights
  const weights = sortedMonths.map((_, i) => i + 1);
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);

  const allCategories = [
    ...new Set(expenses.map((e) => e.category || "Uncategorized")),
  ];

  const forecastByCategory = {};

  allCategories.forEach((category) => {
    let weightedSum = 0;

    sortedMonths.forEach((month, i) => {
      const amount = monthlyData[month]?.[category] || 0;
      weightedSum += amount * weights[i];
    });

    forecastByCategory[category] = parseFloat(
      (weightedSum / totalWeight).toFixed(2)
    );
  });

  const forecastTotal = parseFloat(
    Object.values(forecastByCategory)
      .reduce((sum, val) => sum + val, 0)
      .toFixed(2)
  );

  return {
    total: forecastTotal,
    byCategory: forecastByCategory,
    basedOnMonths: sortedMonths.length,
    message: `Forecast based on ${sortedMonths.length} months of data.`,
  };
};

/**
 * Detects anomalous (unusually high) expenses using Z-score per category.
 *
 * @param {Array} expenses - Array of expense objects
 * @returns {Array} - Expenses flagged as anomalies with a reason
 */
export const detectAnomalies = (expenses) => {
  if (!expenses || expenses.length < 5) return [];

  // Group amounts by category
  const categoryAmounts = {};
  expenses.forEach((expense) => {
    const category = expense.category || "Uncategorized";
    if (!categoryAmounts[category]) categoryAmounts[category] = [];
    categoryAmounts[category].push({ expense, amount: expense.amount });
  });

  const anomalies = [];

  Object.entries(categoryAmounts).forEach(([category, items]) => {
    if (items.length < 3) return; // Not enough data for this category

    const amounts = items.map((i) => i.amount);
    const mean = amounts.reduce((s, a) => s + a, 0) / amounts.length;
    const variance =
      amounts.reduce((s, a) => s + Math.pow(a - mean, 2), 0) / amounts.length;
    const stdDev = Math.sqrt(variance);

    items.forEach(({ expense, amount }) => {
      if (stdDev === 0) return;
      const zScore = (amount - mean) / stdDev;

      // Flag if Z-score > 2 (significantly above average)
      if (zScore > 2) {
        anomalies.push({
          ...expense,
          zScore: parseFloat(zScore.toFixed(2)),
          categoryMean: parseFloat(mean.toFixed(2)),
          reason: `This ${category} expense is ${zScore.toFixed(1)}x above your average of $${mean.toFixed(2)}.`,
        });
      }
    });
  });

  return anomalies;
};

/**
 * Suggests a category for a new expense based on its description
 * using keyword matching against known categories.
 *
 * @param {string} description - Expense description/merchant name
 * @returns {string} - Suggested category
 */
export const suggestCategory = (description) => {
  if (!description) return "Uncategorized";

  const lower = description.toLowerCase().replace(/[^a-z0-9\s]/g, " ");

  const categoryKeywords = {
    Food: [
      "restaurant", "cafe", "coffee", "pizza", "burger", "sushi",
      "grocery", "supermarket", "food", "eat", "dining", "lunch", "dinner",
      "breakfast", "bakery", "deli", "swiggy", "zomato", "uber eats",
    ],
    Transport: [
      "uber", "lyft", "ola", "taxi", "cab", "bus", "metro", "train",
      "fuel", "petrol", "gas station", "parking", "toll", "flight", "airline",
    ],
    Shopping: [
      "amazon", "flipkart", "walmart", "target", "mall", "store",
      "shop", "clothing", "shoes", "apparel", "fashion", "myntra", "meesho",
      "reliance", "tata", "croma", "vijay sales",
      // ✅ Add these
      "mart", "dmart", "avenue supermarts", "big bazaar", "spencer", "easyday",
    ],
    Entertainment: [
      "netflix", "spotify", "prime", "movie", "cinema", "concert",
      "game", "gaming", "theatre", "subscription", "hotstar",
    ],
    Health: [
      "pharmacy", "hospital", "clinic", "doctor", "medicine", "gym",
      "fitness", "wellness", "dentist", "medical",
    ],
    Utilities: [
      "electricity", "water", "internet", "wifi", "phone", "mobile",
      "bill", "utility", "broadband", "recharge",
    ],
    Education: [
      "udemy", "coursera", "book", "tuition", "school", "college",
      "course", "workshop", "seminar", "training",
    ],
    Travel: [
      "hotel", "hostel", "airbnb", "booking", "resort", "vacation",
      "holiday", "trip", "tour", "travel",
    ],
  };

  for (const [category, keywords] of Object.entries(categoryKeywords)) {
    if (keywords.some((keyword) => lower.includes(keyword))) {
      return category;
    }
  }

  return "Uncategorized";
};

/**
 * Generates a monthly spending summary with trends.
 *
 * @param {Array} expenses - Array of expense objects
 * @returns {Object} - Summary with totals, trends, and top categories
 */
export const generateSpendingSummary = (expenses) => {
  if (!expenses || expenses.length === 0) {
    return { message: "No expenses found." };
  }

  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  const thisMonth = expenses.filter((e) => {
    const d = new Date(e.date);
    return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
  });

  const lastMonth = expenses.filter((e) => {
    const d = new Date(e.date);
    const prevMonth = currentMonth === 0 ? 11 : currentMonth - 1;
    const prevYear = currentMonth === 0 ? currentYear - 1 : currentYear;
    return d.getMonth() === prevMonth && d.getFullYear() === prevYear;
  });

  const totalThisMonth = thisMonth.reduce((s, e) => s + e.amount, 0);
  const totalLastMonth = lastMonth.reduce((s, e) => s + e.amount, 0);

  const trend =
    totalLastMonth === 0
      ? null
      : (((totalThisMonth - totalLastMonth) / totalLastMonth) * 100).toFixed(1);

  // Top 3 categories this month
  const categoryTotals = {};
  thisMonth.forEach((e) => {
    const cat = e.category || "Uncategorized";
    categoryTotals[cat] = (categoryTotals[cat] || 0) + e.amount;
  });

  const topCategories = Object.entries(categoryTotals)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 3)
    .map(([category, amount]) => ({ category, amount: parseFloat(amount.toFixed(2)) }));

  return {
    thisMonth: {
      total: parseFloat(totalThisMonth.toFixed(2)),
      count: thisMonth.length,
    },
    lastMonth: {
      total: parseFloat(totalLastMonth.toFixed(2)),
      count: lastMonth.length,
    },
    trend: trend ? `${trend > 0 ? "+" : ""}${trend}%` : "No previous data",
    topCategories,
  };
};