### Project-001: Expense Tracker ###

Here's what it does:

  Commands:
  # Interactive add (prompts for each field)
  node expense.js add
  
  # Quick add with flags
  node expense.js add --category Food --amount 12.50 --note "Lunch"
  
  # Monthly summary (defaults to current month)
  node expense.js summary
  node expense.js summary 2026-04
  
  # List individual entries
  node expense.js list
  node expense.js list 2026-04
  
  Key details:
  - Zero dependencies — pure Node.js built-ins only
  - Expenses saved to expenses.csv in the same folder
  - Summary groups by category, sorted by total descending, with a grand total
  - Notes with commas are safely quoted in the CSV
  - Month argument is optional everywhere; defaults to the current month
