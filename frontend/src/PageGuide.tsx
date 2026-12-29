import { CircleHelp, ChevronDown } from "lucide-react";

const guides: Record<string, [string, string, string]> = {
  Overview: [
    "See what’s left this month.",
    "Monthly savings are income minus expenses for the month you picked. Account balances include earlier months too.",
    "If you earn ₹30,000 and spend ₹22,000, you saved ₹8,000 this month. Your bank balance may be higher if you already had money.",
  ],
  Transactions: [
    "Record where money came from and where it went.",
    "Choose Income when you receive money, Expense when you spend it, or Transfer when you move it between your own accounts.",
    "Withdrew ₹1,000 at an ATM? Transfer ₹1,000 from Bank to Cash. If you spend ₹150 on lunch, record just ₹150 as a Cash expense.",
  ],
  Budgets: [
    "Set a monthly spending limit and see how much is left.",
    "Choose a month and set a limit for a category. Recording an expense in that category uses part of the limit. Setting a budget doesn’t move money.",
    "With a ₹4,000 food budget and ₹2,500 spent, you have ₹1,500 left for food this month.",
  ],
  Categories: [
    "Organise expenses and income with labels you’ll reuse.",
    "A category tells you what you spent money on. A source tells you how you received it. Choose these labels when recording a transaction.",
    "Use Food for lunch and Salary for your pay. Add a Tuition source if you also earn money by tutoring.",
  ],
  "Savings goals": [
    "Work out how much to save each month for a deadline.",
    "Enter the full price, what you’ve saved and how long you have. Compare the monthly amount you need with what you can usually put aside. To test a purchase without committing to a goal, open Money planner.",
    "A ₹60,000 laptop with ₹12,000 already saved leaves ₹48,000 to go. Over 12 months that’s ₹4,000 a month before growth.",
  ],
  Investments: [
    "Estimate how your money could grow over time.",
    "Enter what you can invest, a time period and an assumed rate. Compare what you put in with the projected final amount. Try a lower rate to see how much depends on growth.",
    "₹2,000 a month for a year adds up to ₹24,000 in deposits. Any extra depends on the return. Projections are estimates.",
  ],
  Insights: [
    "Find out where your spending goes.",
    "Check the time period first. Look at your biggest categories, then review the transactions behind them. Open Compare to see which categories changed between two months.",
    "If spending is ₹3,000 higher this month, check for a one-time bill before changing your monthly budget.",
  ],
  "Ask Buddy": [
    "Ask a question about your money in everyday words.",
    "Start with a single question. Check the dates and amounts in the answer against your records. Missing expenses can change the result.",
    "Try asking “How much did I spend on food this month?”",
  ],
  Settings: [
    "Manage your sign-in and who shares your workspace.",
    "Open My account to change your password. Use Households when you want to keep shared expenses separate from your personal records.",
    "To record rent with family members, create a shared household and switch to it before adding rent.",
  ],
};
export default function PageGuide({ page }: { page: string }) {
  const guide = guides[page];
  if (!guide) return null;
  return (
    <details className="pageGuide">
      <summary>
        <CircleHelp size={18} />
        <span>{guide[0]}</span>
        <strong>See example</strong>
        <ChevronDown size={16} />
      </summary>
      <div>
        <p>{guide[1]}</p>
        <p>{guide[2]}</p>
      </div>
    </details>
  );
}
