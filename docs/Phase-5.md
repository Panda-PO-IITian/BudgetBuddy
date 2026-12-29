# Insights walkthrough

Use a fresh, fictional account. Sign in and open **Insights** in your personal workspace. The separate sample dashboard does not write to the database.

## Import the example

1. Open **Import** and download [Sample CSV](../frontend/public/assets/sample-statement.csv). Choose Bank and preview the file. Review the dates, labels, amounts and warnings.
2. The file has ten rows. The last grocery purchase repeats an earlier reference. It is blocked. Confirming the other nine adds ₹99,400 to Bank. Preview the same file again. All ten rows should be blocked.
3. Open **Reports**, choose November 2026 and download the PDF. Compare the figures with the last row of this table. Choose the year 2026 for the combined totals.

| Month | Income | Food | Transport | Net spending | Savings |
| --- | ---: | ---: | ---: | ---: | ---: |
| September 2026 | ₹40,000 | ₹4,800 | ₹1,200 | ₹6,000 | ₹34,000 |
| October 2026 | ₹40,000 | ₹4,600 | ₹1,200 | ₹5,800 | ₹34,200 |
| November 2026 | ₹40,000 | ₹7,600 | ₹1,200 | ₹8,800 | ₹31,200 |
| Total | ₹1,20,000 | ₹17,000 | ₹3,600 | ₹20,600 | ₹99,400 |

The sample has fixed dates for reproducible reports. Trends follow the server calendar. To try the forecast in a later month, use a fresh account and change the three months in the file to the three immediately preceding calendar months before importing. Keep both copies of the repeated row identical.

### Preparing another fictional file

Use comma-separated UTF-8 CSV or a single XLSX worksheet. Keep one header row, one account, up to 300 transactions, 40 columns and 2 MB. Remove extra title rows, totals, formulas, external links and macros. Keep references as text to preserve leading zeros. The app accepts ordinary values and Excel date cells.

- Use Date in YYYY-MM-DD or DD/MM/YYYY format and Description up to 120 characters. Keep only one date column if a bank provides both transaction and value dates.
- Use a signed Amount, positive for income and negative for expenses, or positive Debit and Credit columns with only one amount per row. Use at most two decimal places. Quote CSV fields containing commas.
- Optional columns are Account, Category and Reference. Account must match the destination. Use **Remember** on a selected row to reuse its corrected category for that description and entry type within this workspace.
- Leave transfers, ATM withdrawals, refunds and reversals unchecked. Use their dedicated ledger actions to preserve the correct accounting.

Preview checks existing entries and earlier rows in the file. A repeated reference for the same account is blocked. Where a reference is missing, matching date, account, signed amount and normalized description can also block an entry. Same-day amounts with different descriptions or references may be flagged for review. Only select these after verifying that they are separate payments. If two genuine purchases are indistinguishable, record the second manually after checking the ledger.

Confirmation rechecks the file and writes all selected rows together. Imported references remain marked after a reversal. Use a corrected manual entry when needed. The raw file is not retained. The workspace keeps confirmed entries, matching details and any rules you choose to save.

## Read the trend and schedule a payment

**Trends** shows the previous six completed calendar months. A dash means no eligible records. Missing history can distort results, including months where only a salary was entered. Compare the two latest completed months. An increase of at least ₹500 and 50% is flagged. A new category starting at zero needs a ₹500 increase. Marking an increase expected changes its review status only.

In the example, November food spending rose ₹3,000. The Metro pass appears in three months with matching amount, account and description. Use **Set up** to prepare a reminder. Check the first due date before saving it.

**Recurring** supports monthly or annual income and expenses. Record a due occurrence, skip it or stop the schedule. Recording the ₹1,200 payment once reduces the sample balance to ₹98,200. If a matching amount and entry type already exist on that date in the same account, verify the payment before skipping. Use manual entry for a genuinely distinct payment. A 31st-of-the-month schedule uses the last day in shorter months and returns to the 31st where possible.

## Understand the estimate

Net spending equals gross expenses less posted refunds. Savings equals income less net spending. Reversed entries, transfers and balance corrections stay out of both figures. A refund affects the month when it is posted.

The current month's spending estimate uses the mean of the previous three completed months, provided each has at least one income, expense or refund. For the example, ₹20,600 divided by three gives ₹6,866.67. The median is ₹6,000. The median is less sensitive to one unusually costly month. Neither forecast changes a savings goal or posts an entry.

To measure error, the app looks back over 12 completed months. For each eligible month it predicts spending using just the previous three months, then compares the estimate with actual net spending. Mean absolute error (MAE) is the average size of these differences in rupees. Gaps invalidate the affected windows. Three consecutive months suffice for an estimate, but scoring it requires a fourth observed month.

### Optional offline experiment

Run the following from the project root in a separate Python 3.12 virtual environment. The app works without Python.

```sh
python -m pip install -r research/requirements.txt
python research/backtest.py
```

The script generates 100 fictional profiles over 36 months. It fits a scaled Ridge regression using three months each of earlier income and spending. The first 24 months provide 2,100 training examples after allowing for the initial lag. The last 12 months provide 1,200 predictions on later dates for the same profiles. Mean excess averages the positive part of predicted minus actual spending across all test observations.

| Income pattern | Method | Test months across profiles | MAE (INR) | Mean excess (INR) |
| --- | --- | ---: | ---: | ---: |
| Regular | Rolling mean | 600 | 4,890.59 | 2,382.97 |
| Regular | Rolling median | 600 | 5,095.47 | 2,409.34 |
| Regular | Ridge | 600 | 4,819.00 | 2,253.82 |
| Uneven | Rolling mean | 600 | 5,698.20 | 2,799.90 |
| Uneven | Rolling median | 600 | 5,887.27 | 2,543.81 |
| Uneven | Ridge | 600 | 5,732.98 | 2,895.24 |

Ridge reduced MAE slightly for regular incomes and increased it for uneven incomes. These synthetic results cannot establish accuracy for real households. The application uses the simpler rolling mean and shows the median alongside it. No private records are used for training.

## Compare and export

**Compare → My spending** compares any two recorded months from the last six complete months. Net expense changes include refunds and custom categories. Missing months are never treated as a zero. For an optional illustration select **Example groups**, choose a simulated group by age band, income and household size, then choose **Compare spending**. It shows the last completed month, the group size, mean and median for standard categories including zero spending. Missing personal history appears as a dash. Groups are fixed and separate. The 55+ example falls below the 30-member minimum, so its count and statistics are withheld. No user's ledger contributes to a group. These figures are examples for learning, not spending targets.

**Reports** covers a single month or calendar year, including partial current periods through today. The activity list keeps reversed entries visible for audit. The PDF shortens long descriptions and may substitute unsupported characters. The Excel workbook keeps full descriptions, transaction IDs and numeric amounts across Summary, Categories and Activity. Keep both downloads private.
