export interface BugSamplePreset {
  id: string;
  label: string;
  summary: string;
  projectName: string;
  title: string;
  description: string;
  errorMessage: string;
  language: string;
  codeSnippet: string;
}

export const BUG_SAMPLE_PRESETS: BugSamplePreset[] = [
  {
    id: 'login-click',
    label: 'Login Button Issue',
    summary: 'Verified fix path',
    projectName: 'CampusPortal Web',
    title: 'Login button is not responding on click',
    description:
      'Users type their email and password on the sign-in screen, but clicking the Login button does nothing and no error appears on the page.',
    errorMessage: 'TypeError: Cannot read properties of null (reading "addEventListener")',
    language: 'JavaScript',
    codeSnippet: `const loginBtn = document.querySelector('#login-submit');
loginBtn.addEventListener('click', () => {
  submitCredentials();
});`,
  },
  {
    id: 'discount-conflict',
    label: 'Discount Conflict',
    summary: 'Triggers conflict detection',
    projectName: 'FreshCart Checkout',
    title: 'Flat discount coupon returns negative bill total',
    description:
      'When a student applies a 250 INR flat coupon on a 180 INR item, the checkout screen displays -70 INR. Unsure whether the total should clamp to zero or reject the coupon.',
    errorMessage: 'AssertionError: Expected total >= 0, received -70',
    language: 'Python',
    codeSnippet: `def calculate_total(subtotal, discount):
    return round(subtotal - discount, 2)`,
  },
  {
    id: 'grade-average',
    label: 'Grade Average Crash',
    summary: 'Python ZeroDivisionError',
    projectName: 'MarksTracker CLI',
    title: 'Average grade calculator crashes for new students',
    description:
      'Opening the summary page for a newly enrolled student with zero uploaded assignments crashes the entire grade report.',
    errorMessage: 'ZeroDivisionError: division by zero',
    language: 'Python',
    codeSnippet: `def calculate_average(scores):
    total = sum(scores)
    return total / len(scores)`,
  },
  {
    id: 'retry-rollback',
    label: 'Retry Double Charge',
    summary: 'Triggers safe rollback',
    projectName: 'PayFlow Worker',
    title: 'Retry helper risks duplicate payment on timeout',
    description:
      'After adding a quick catch-block retry for gateway timeouts, staging tests detected two charges fired for a single order during slow responses.',
    errorMessage: 'DuplicateTransactionError: request executed twice after timeout',
    language: 'JavaScript',
    codeSnippet: `async function processPayment(order, gateway) {
  try {
    return await gateway.charge(order.amount);
  } catch (err) {
    return await gateway.charge(order.amount);
  }
}`,
  },
];
