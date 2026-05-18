#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const readline = require("readline");

const CSV_FILE = path.join(__dirname, "expenses.csv");
const CSV_HEADER = "date,category,amount,note\n";

// ── CSV helpers ──────────────────────────────────────────────────────────────

function ensureFile() {
  if (!fs.existsSync(CSV_FILE)) {
    fs.writeFileSync(CSV_FILE, CSV_HEADER);
  }
}

function readExpenses() {
  ensureFile();
  const lines = fs.readFileSync(CSV_FILE, "utf8").trim().split("\n");
  // skip header
  return lines.slice(1).filter(Boolean).map(parseLine);
}

function parseLine(line) {
  // Handle quoted fields (note may contain commas)
  const cols = [];
  let cur = "";
  let inQuotes = false;
  for (const ch of line) {
    if (ch === '"') { inQuotes = !inQuotes; continue; }
    if (ch === "," && !inQuotes) { cols.push(cur); cur = ""; continue; }
    cur += ch;
  }
  cols.push(cur);
  const [date, category, amount, ...noteParts] = cols;
  return { date, category, amount: parseFloat(amount), note: noteParts.join(",") };
}

function escapeField(val) {
  const s = String(val ?? "");
  return s.includes(",") || s.includes('"') ? `"${s.replace(/"/g, '""')}"` : s;
}

function appendExpense(expense) {
  ensureFile();
  const row = [
    expense.date,
    escapeField(expense.category),
    expense.amount.toFixed(2),
    escapeField(expense.note),
  ].join(",") + "\n";
  fs.appendFileSync(CSV_FILE, row);
}

// ── Prompt helper ────────────────────────────────────────────────────────────

function prompt(rl, question) {
  return new Promise((resolve) => rl.question(question, resolve));
}

// ── Commands ─────────────────────────────────────────────────────────────────

async function cmdAdd(args) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  // Allow --category / --amount / --note flags to skip prompts
  const flags = parseFlags(args);

  const category = flags.category || (await prompt(rl, "Category: ")).trim();
  if (!category) { console.error("Category is required."); rl.close(); process.exit(1); }

  const amountStr = flags.amount || (await prompt(rl, "Amount: ")).trim();
  const amount = parseFloat(amountStr);
  if (isNaN(amount) || amount <= 0) { console.error("Amount must be a positive number."); rl.close(); process.exit(1); }

  const note = flags.note !== undefined ? flags.note : (await prompt(rl, "Note (optional): ")).trim();

  rl.close();

  const date = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
  appendExpense({ date, category, amount, note });
  console.log(`\nSaved: ${category}  $${amount.toFixed(2)}  ${date}${note ? `  — ${note}` : ""}`);
}

function cmdSummary(args) {
  // Accepts optional YYYY-MM argument, defaults to current month
  const monthArg = args.find((a) => /^\d{4}-\d{2}$/.test(a));
  const month = monthArg || new Date().toISOString().slice(0, 7);

  const expenses = readExpenses().filter((e) => e.date.startsWith(month));

  if (expenses.length === 0) {
    console.log(`No expenses found for ${month}.`);
    return;
  }

  // Group by category
  const groups = {};
  for (const e of expenses) {
    const key = e.category || "Uncategorized";
    groups[key] = (groups[key] || 0) + e.amount;
  }

  const sorted = Object.entries(groups).sort((a, b) => b[1] - a[1]);
  const grandTotal = sorted.reduce((s, [, v]) => s + v, 0);

  const COL_CAT = 20;
  const COL_AMT = 10;

  console.log(`\n  Monthly Summary — ${month}`);
  console.log("  " + "─".repeat(COL_CAT + COL_AMT + 2));
  console.log(`  ${"Category".padEnd(COL_CAT)} ${"Amount".padStart(COL_AMT)}`);
  console.log("  " + "─".repeat(COL_CAT + COL_AMT + 2));

  for (const [cat, total] of sorted) {
    console.log(`  ${cat.padEnd(COL_CAT)} ${("$" + total.toFixed(2)).padStart(COL_AMT)}`);
  }

  console.log("  " + "─".repeat(COL_CAT + COL_AMT + 2));
  console.log(`  ${"TOTAL".padEnd(COL_CAT)} ${("$" + grandTotal.toFixed(2)).padStart(COL_AMT)}`);
  console.log(`\n  ${expenses.length} expense(s) recorded.\n`);
}

function cmdList(args) {
  const monthArg = args.find((a) => /^\d{4}-\d{2}$/.test(a));
  const month = monthArg || new Date().toISOString().slice(0, 7);

  const expenses = readExpenses()
    .filter((e) => e.date.startsWith(month))
    .sort((a, b) => a.date.localeCompare(b.date));

  if (expenses.length === 0) {
    console.log(`No expenses found for ${month}.`);
    return;
  }

  console.log(`\n  Expenses — ${month}\n`);
  for (const e of expenses) {
    const note = e.note ? `  ${e.note}` : "";
    console.log(`  ${e.date}  ${e.category.padEnd(16)} $${e.amount.toFixed(2).padStart(8)}${note}`);
  }
  console.log();
}

// ── Flag parser ──────────────────────────────────────────────────────────────

function parseFlags(args) {
  const flags = {};
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith("--")) {
      const key = args[i].slice(2);
      flags[key] = args[i + 1] && !args[i + 1].startsWith("--") ? args[++i] : true;
    }
  }
  return flags;
}

// ── Help ─────────────────────────────────────────────────────────────────────

function printHelp() {
  console.log(`
  Expense Tracker

  Usage:
    node expense.js add                              Interactive add
    node expense.js add --category Food --amount 12.50 --note "Lunch"
    node expense.js summary [YYYY-MM]               Monthly summary (default: this month)
    node expense.js list    [YYYY-MM]               List individual expenses
    node expense.js help
`);
}

// ── Main ─────────────────────────────────────────────────────────────────────

const [, , command, ...rest] = process.argv;

switch (command) {
  case "add":
    cmdAdd(rest).catch((e) => { console.error(e.message); process.exit(1); });
    break;
  case "summary":
    cmdSummary(rest);
    break;
  case "list":
    cmdList(rest);
    break;
  case "help":
  case "--help":
  case "-h":
  case undefined:
    printHelp();
    break;
  default:
    console.error(`Unknown command: ${command}`);
    printHelp();
    process.exit(1);
}
