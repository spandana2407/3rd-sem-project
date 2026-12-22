export interface LiteracyArticle {
  id: string;
  number: string;
  title: string;
  topic: string;
  readMinutes: number;
  summary: string;
  image?: string;
  keyTakeaways: string[];
  sections: {
    heading: string;
    body: string;
  }[];
  example: {
    title: string;
    scenario: string;
    outcome: string;
  };
  tips: string[];
}

export const LITERACY_ARTICLES: LiteracyArticle[] = [
  {
    id: 'intro-financial-literacy',
    number: '01',
    title: 'Introduction to Financial Literacy',
    topic: 'Foundations',
    readMinutes: 4,
    summary: 'Understand the five core habits—earning, budgeting, saving, borrowing wisely, and investing—that shape lifelong money confidence.',
    image: '/src/assets/images/literacy_budgeting_1797945512244.jpg',
    keyTakeaways: [
      'Financial literacy means knowing how money flows into and out of your life.',
      'Small, consistent habits outperform sudden, extreme cutbacks.',
      'Tracking expenses for just 30 days reveals hidden spending leaks.',
    ],
    sections: [
      {
        heading: 'What Is Financial Literacy?',
        body: 'Financial literacy is the ability to understand and effectively use everyday money skills—budgeting, saving, managing debt, reading bank statements, and protecting yourself from fraud. You do not need to be a banker or math prodigy to master it.',
      },
      {
        heading: 'The Five Pillars of Personal Finance',
        body: 'Healthy finances rest on five connected habits: (1) Earn steadily and understand your net take-home pay, (2) Spend less than you earn using a written budget, (3) Save automatically for emergencies and future goals, (4) Borrow only when the asset or outcome justifies the interest cost, and (5) Invest patiently so inflation does not erode your purchasing power.',
      },
    ],
    example: {
      title: 'Real-World Snapshot',
      scenario: 'Priya earns $2,000 a month and never checks her bank app. Small food deliveries and unused subscriptions quietly consume $280 every month.',
      outcome: 'After recording every purchase in FinPulse for one month, she cancels two subscriptions and cooks twice more per week—freeing up $210/month ($2,520/year) for her savings goal.',
    },
    tips: [
      'Check your account balance and recent transactions at least once a week.',
      'Know your exact monthly fixed costs (rent, utilities, tuition, transport).',
      'Set one realistic 90-day money goal before tackling complex investing.',
    ],
  },
  {
    id: 'importance-of-saving',
    number: '02',
    title: 'Importance of Saving Money',
    topic: 'Savings',
    readMinutes: 4,
    summary: 'Why paying yourself first creates freedom, reduces daily stress, and protects you from unexpected life expenses.',
    image: '/src/assets/images/literacy_savings_1797945513555.jpg',
    keyTakeaways: [
      'Saving is income minus expenses—only when you set savings aside first.',
      'Even saving 5–10% of modest income builds strong financial momentum.',
      'Separate goal accounts prevent accidental spending of saved funds.',
    ],
    sections: [
      {
        heading: 'Pay Yourself First',
        body: 'Most beginners wait until the end of the month to save "whatever is left." Usually nothing is left. Reversing the formula—transferring savings on payday before discretionary spending—ensures consistent progress.',
      },
      {
        heading: 'Why Cash Cushion Matters',
        body: 'Savings act as a shock absorber. Whether your laptop fails before exams, a family member needs urgent medicine, or a job ends unexpectedly, savings stop you from turning to high-interest credit cards or risky informal loans.',
      },
    ],
    example: {
      title: 'The Power of Small Daily Savings',
      scenario: 'Setting aside just $5 a day instead of impulse snacks equals $150 every month.',
      outcome: 'In one year you accumulate $1,800 before interest. In five years at a 5% annual return, that quiet habit grows past $10,200.',
    },
    tips: [
      'Automate a recurring transfer to savings the day after your paycheck arrives.',
      'Give every savings bucket a specific name (e.g., "Emergency Fund" or "Exam Fees").',
      'Use the 24-hour rule before buying non-essential items online.',
    ],
  },
  {
    id: 'prepare-monthly-budget',
    number: '03',
    title: 'How to Prepare a Monthly Budget',
    topic: 'Budgeting',
    readMinutes: 5,
    summary: 'A step-by-step guide to the classic 50/30/20 framework and practical category limits you can apply immediately.',
    keyTakeaways: [
      'Allocate 50% to needs, 30% to wants, and 20% to savings or debt payoff.',
      'Adjust percentages honestly if rent or tuition consumes more than 50%.',
      'Review budgets on the last weekend of each month and refine limits.',
    ],
    sections: [
      {
        heading: 'Start with Net Income',
        body: 'Always build your budget around take-home pay (after taxes and mandatory deductions), never gross salary. If your income varies each month from freelancing or shifts, base your fixed budget on your lowest typical month.',
      },
      {
        heading: 'The 50 / 30 / 20 Rule',
        body: 'Divide your monthly income into three buckets: 50% for Needs (housing, groceries, utilities, minimum loan payments, essential transport), 30% for Wants (dining out, streaming, hobbies, shopping), and 20% for Savings & Debt Repayment (emergency fund, investments, extra loan payments).',
      },
    ],
    example: {
      title: 'Sample Budget on $3,000 / Month',
      scenario: 'A young professional takes home $3,000 after taxes.',
      outcome: 'Needs: $1,500 (Rent $850, Groceries $320, Utilities $180, Transport $150). Wants: $900 (Dining, Entertainment, Shopping). Savings: $600 ($400 Emergency Fund + $200 Investment).',
    },
    tips: [
      'Set warning alerts at 80% of each category budget so you can slow down early.',
      'Include irregular annual costs (insurance, textbooks, festivals) divided by 12.',
      'A budget is a flexible plan, not a punishment—update it when life changes.',
    ],
  },
  {
    id: 'banking-digital-payments',
    number: '04',
    title: 'Banking and Digital Payments',
    topic: 'Banking',
    readMinutes: 4,
    summary: 'Navigate savings accounts, checking accounts, UPI, cards, and instant transfers with lower fees and fewer surprises.',
    keyTakeaways: [
      'Checking accounts handle daily spending; savings accounts earn interest.',
      'Debit cards spend your own money; credit cards borrow money you must repay.',
      'Always verify payee name and amount before authorizing instant transfers.',
    ],
    sections: [
      {
        heading: 'Choosing the Right Account',
        body: 'Keep day-to-day bill money in a zero-fee or low-fee checking/savings account with reliable digital access. Look closely at minimum balance requirements, ATM withdrawal charges, and annual card fees.',
      },
      {
        heading: 'Smart Digital Payment Habits',
        body: 'Instant payment networks like UPI, bank transfers, and contactless cards are fast and trackable. Every digital payment leaves a receipt—making it effortless to reconcile with FinPulse at week’s end.',
      },
    ],
    example: {
      title: 'Debit vs. Credit Timing',
      scenario: 'Rahul spends $400 on a credit card and pays only the $20 minimum due.',
      outcome: 'At 24% APR, carrying that balance creates steep interest charges. Paying the full statement balance before the due date costs $0 in interest and builds a strong credit history.',
    },
    tips: [
      'Enable instant SMS and email alerts for every transaction above $1.',
      'Never pay a fee to transfer money between your own accounts when free rails exist.',
      'Download and archive monthly bank statements for tax and warranty proof.',
    ],
  },
  {
    id: 'emergency-funds',
    number: '05',
    title: 'Emergency Funds',
    topic: 'Protection',
    readMinutes: 4,
    summary: 'How much liquid cash you actually need, where to safely keep it, and how to rebuild it after an unexpected event.',
    keyTakeaways: [
      'Target 3 to 6 months of essential living expenses—not total income.',
      'Keep emergency money liquid, safe, and separate from your spending account.',
      'Start with a starter milestone of $500 or $1,000 before scaling up.',
    ],
    sections: [
      {
        heading: 'What Counts as a Real Emergency?',
        body: 'Job loss, urgent medical bills, critical car or appliance repairs, and emergency family travel qualify. Holiday sales, concert tickets, or planned gadget upgrades are savings goals—not emergencies.',
      },
      {
        heading: 'Where to Keep Your Fund',
        body: 'Store your emergency cash in an insured high-yield savings account or liquid money market account where you can withdraw within 24 hours without losing principal. Avoid locking emergency funds in volatile stocks or illiquid long-term deposits.',
      },
    ],
    example: {
      title: 'Calculating Your Target',
      scenario: 'Your essential monthly bills (rent, food, utilities, transport, insurance) equal $1,400.',
      outcome: 'A 3-month emergency fund target is $4,200; a 6-month target for freelancers or single-income households is $8,400.',
    },
    tips: [
      'Save tax refunds, bonuses, or monetary gifts directly into your emergency fund.',
      'Once you spend from it for a genuine emergency, pause optional spending to refill it.',
      'Review your target once a year as rent or family expenses change.',
    ],
  },
  {
    id: 'loans-interest-rates',
    number: '06',
    title: 'Loans and Interest Rates',
    topic: 'Borrowing',
    readMinutes: 5,
    summary: 'Understand simple vs. compound interest, APR, loan tenure trade-offs, and how to compare borrowing offers clearly.',
    keyTakeaways: [
      'Always compare total repayment cost, not just the monthly installment.',
      'A longer loan tenure lowers monthly payments but dramatically raises total interest.',
      'Prioritize paying off highest-interest debt first (avalanche method).',
    ],
    sections: [
      {
        heading: 'Simple vs. Compound Interest',
        body: 'Simple interest is calculated only on the original principal. Compound interest is calculated on the principal plus previously accumulated interest—which helps savers grow wealth faster, and makes unpaid credit card debt balloon quickly.',
      },
      {
        heading: 'Reading APR and Hidden Fees',
        body: 'The Annual Percentage Rate (APR) reflects the true yearly cost of borrowing including processing fees. Always ask about prepayment penalties, late fees, and whether the interest rate is fixed or variable.',
      },
    ],
    example: {
      title: 'Tenure Impact on a $10,000 Loan at 10%',
      scenario: 'Comparing a 2-year loan vs. a 5-year loan for the same amount.',
      outcome: '2-year plan: ~$461/mo, total interest ~$1,075. 5-year plan: ~$212/mo, total interest ~$2,748—more than double the interest cost!',
    },
    tips: [
      'Use FinPulse’s Simple & Compound Interest calculators before signing any loan.',
      'Avoid borrowing for depreciating lifestyle purchases whenever possible.',
      'Keep total monthly loan payments comfortably below 20–30% of net income.',
    ],
  },
  {
    id: 'intro-investments',
    number: '07',
    title: 'Introduction to Investments',
    topic: 'Growth',
    readMinutes: 5,
    summary: 'Learn the basics of inflation, risk vs. return, diversification, and why time in the market matters more than timing it.',
    keyTakeaways: [
      'Inflation quietly reduces the buying power of idle cash over time.',
      'Higher potential returns always come with higher short-term risk.',
      'Diversifying across asset types lowers the impact of any single loss.',
    ],
    sections: [
      {
        heading: 'Saving vs. Investing',
        body: 'Saving protects money for short-term needs (0–3 years) with near-zero risk. Investing puts money to work in assets like index funds, bonds, or retirement accounts for long-term goals (5+ years) so growth can outpace inflation.',
      },
      {
        heading: 'The Magic of Diversification',
        body: 'Avoid putting all your savings into one stock, one trend, or one tip from social media. Broad index funds or balanced portfolios spread your money across dozens or hundreds of companies and bonds.',
      },
    ],
    example: {
      title: 'Starting Early vs. Starting Late',
      scenario: 'Asha invests $200/month starting at age 22; Ben invests $200/month starting at age 32 (assuming 8% average annual return).',
      outcome: 'By age 52, Asha has ~$298,000 (from $72,000 contributed), while Ben has ~$118,000 (from $48,000 contributed). Ten extra years of compounding more than doubles the result.',
    },
    tips: [
      'Build your emergency fund and clear high-interest debt before investing heavily.',
      'Stay skeptical of "guaranteed high return" promises—they are major red flags.',
      'Contribute steadily each month instead of trying to predict market highs and lows.',
    ],
  },
  {
    id: 'online-banking-safety',
    number: '08',
    title: 'Online Banking Safety',
    topic: 'Security',
    readMinutes: 4,
    summary: 'Essential everyday habits to keep your bank accounts, payment apps, and devices protected against unauthorized access.',
    image: '/src/assets/images/literacy_security_1797945514123.jpg',
    keyTakeaways: [
      'Use unique passwords and enable two-factor authentication (2FA) everywhere.',
      'Never perform banking transfers on unsecured public Wi-Fi networks.',
      'Never share your PIN, CVV, OTP, or recovery phrases with anyone.',
    ],
    sections: [
      {
        heading: 'Securing Your Devices and Accounts',
        body: 'Keep your phone and laptop operating systems updated, lock devices with biometrics or a strong passcode, and use a password manager so every banking app has a distinct, hard-to-guess password.',
      },
      {
        heading: 'Safe Browsing and App Downloads',
        body: 'Always install banking apps exclusively from official app stores. Type your bank’s website address directly into the browser rather than clicking links inside unexpected emails or text messages.',
      },
    ],
    example: {
      title: 'Spotting a Fake Login Link',
      scenario: 'You receive a text claiming "Your bank card is locked! Verify immediately at secure-mybank-alert.net."',
      outcome: 'Ignore the link completely. Open your official bank app directly or call the phone number printed on the back of your card to check.',
    },
    tips: [
      'Turn on transaction limits for online and international card payments.',
      'Review active logged-in devices in your email and banking settings every quarter.',
      'Sign out of banking portals immediately on any shared or public computer.',
    ],
  },
  {
    id: 'avoiding-financial-fraud',
    number: '09',
    title: 'Avoiding Financial Fraud',
    topic: 'Security',
    readMinutes: 5,
    summary: 'Recognize phishing, fake job offers, OTP scams, QR code traps, and Ponzi schemes before losing a single dollar.',
    keyTakeaways: [
      'Remember: scanning a QR code or entering a PIN always SENDS money, never receives it.',
      'Urgency and secrecy ("Act in 10 minutes, tell nobody") are classic scammer tactics.',
      'Report suspected fraud to your bank immediately to maximize recovery chances.',
    ],
    sections: [
      {
        heading: 'Common Scams Targeting the Public',
        body: 'Watch out for (1) Fake customer-care numbers listed on search engines, (2) Remote-access screen-sharing requests ("Install this app so we can issue a refund"), (3) "Double your money" investment groups on messaging apps, and (4) Fake parcel or tax-penalty calls demanding immediate payment.',
      },
      {
        heading: 'What to Do If You Suspect Fraud',
        body: 'Pause immediately, hang up, and freeze your card or account inside your official banking app. Change passwords for both your bank and primary email, document screenshots and transaction IDs, and report the incident to your bank and national cybercrime helpline right away.',
      },
    ],
    example: {
      title: 'The Refund QR Code Trap',
      scenario: 'A buyer on a classifieds site offers to send money immediately and sends a QR code asking you to "enter your PIN to receive funds."',
      outcome: 'Legitimate incoming payments never require your PIN or scanning a receive-code. Stop the chat and report the listing.',
    },
    tips: [
      'No legitimate bank, police officer, or tax agency asks for OTPs over the phone.',
      'Verify urgent money requests from friends or relatives by calling their known number.',
      'If an offer sounds too good to be true, pause and consult a trusted family member.',
    ],
  },
];
