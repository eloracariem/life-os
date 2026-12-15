// One definition of every editable record: which Notion database it lives in and
// which properties the app can edit. The server uses it to validate and write;
// the browser receives it (without database ids) to draw the edit forms.
import { DS } from './notion';

const AREAS8 = ['Financial Independence', 'Home & Moving Out', 'Freelance Career', 'Business', 'Learning & Skills', 'Personal Life', 'Wellbeing', 'Brand'];
const PRIO = ['High', 'Medium', 'Low'];
const S5 = ['1', '2', '3', '4', '5'];
const CUR = ['EUR', 'USD', 'Other'];

// f(property, kind, label, extra): extra is the option list (select/status/multi)
// or the target record type (relation).
const f = (p, k, l, x, more) => ({ p, k, l, ...(Array.isArray(x) ? { o: x } : x ? { to: x } : {}), ...(more || {}) });

export const SCHEMA = {
  task: { ds: DS.tasks, name: 'Task', fields: [
    f('Task', 'title', 'Task'),
    f('Status', 'status', 'Status', ['Not Started', 'In Progress', 'Done']),
    f('Priority', 'select', 'Priority', PRIO),
    f('Due Date', 'date', 'Due date'),
    f('Start Date', 'date', 'Start date'),
    f('Project', 'relation', 'Project', 'project'),
    f('Client', 'relation', 'Client (freelance work)', 'client'),
    f('Life Area', 'select', 'Life area', [...AREAS8, 'Admin']),
    f('Business', 'relation', 'Business', 'business'),
    f('Business Idea', 'relation', 'Business idea', 'idea'),
    f('Top 3 Today', 'checkbox', 'One of my top 3 today'),
    f('Energy', 'select', 'Energy needed', ['Low', 'Medium', 'High']),
    f('Context', 'select', 'Context', ['Computer', 'Phone', 'Errands', 'Home', 'Other']),
    f('Estimated Minutes', 'number', 'Estimated minutes'),
    f('Actual Minutes', 'number', 'Actual minutes'),
    f('Recurrence', 'select', 'Repeats', ['None', 'Daily', 'Weekly', 'Monthly']),
    f('Next Step', 'long', 'Next step and notes')
  ] },
  project: { ds: DS.projects, name: 'Project', fields: [
    f('Project', 'title', 'Project'),
    f('Status', 'status', 'Status', ['Planning', 'Active', 'Blocked', 'Done']),
    f('Priority', 'select', 'Priority', PRIO),
    f('Life Area', 'select', 'Life area', AREAS8),
    f('Milestone', 'relation', 'Milestone', 'milestone'),
    f('Client', 'relation', 'Client', 'client'),
    f('Start Date', 'date', 'Start date'),
    f('Deadline', 'date', 'Deadline'),
    f('Business', 'relation', 'Business', 'business'),
    f('Business Idea', 'relation', 'Business idea', 'idea'),
    f('Expected Revenue (EUR)', 'number', 'Expected revenue (€)'),
    f('Actual Revenue (EUR)', 'number', 'Actual revenue (€)'),
    f('Estimated Hours', 'number', 'Estimated hours'),
    f('Claude / AI Conversation', 'url', 'AI conversation link'),
    f('Description', 'long', 'Description'),
    f('Next Action', 'text', 'Next action'),
    f('Notes', 'long', 'Notes')
  ] },
  goal: { ds: DS.goals, name: 'Goal', fields: [
    f('Goal', 'title', 'Goal'),
    f('Goal Type', 'select', 'Type', ['Annual', '90-Day', 'Personal']),
    f('Status', 'status', 'Status', ['Not Started', 'Active', 'Paused', 'Achieved']),
    f('Priority', 'select', 'Priority', PRIO),
    f('Life Area', 'select', 'Life area', AREAS8),
    f('Parent Goal', 'relation', 'Part of (annual goal)', 'goal'),
    f('Business', 'relation', 'Business', 'business'),
    f('Business Idea', 'relation', 'Business idea', 'idea'),
    f('Start Date', 'date', 'Start date'),
    f('Target Date', 'date', 'Target date'),
    f('Money Target (EUR)', 'number', 'Money target: profit to reach (€)'),
    f('Money Counts', 'select', 'What counts towards it', ['All business money', 'Only linked work']),
    f('Money Adjustment (EUR)', 'number', 'Manual correction (€, can be negative)'),
    f('Description', 'long', 'Description'),
    f('Success Criteria', 'long', 'How I will know it is done'),
    f('Next Action', 'text', 'Next action'),
    f('Notes', 'long', 'Notes')
  ] },
  milestone: { ds: DS.milestones, name: 'Milestone', fields: [
    f('Milestone', 'title', 'Milestone'),
    f('Status', 'status', 'Status', ['Not Started', 'In Progress', 'Done']),
    f('Goal', 'relation', 'Goal', 'goal'),
    f('Target Date', 'date', 'Target date'),
    f('Business', 'relation', 'Business', 'business'),
    f('Business Idea', 'relation', 'Business idea', 'idea'),
    f('Revenue Target (EUR)', 'number', 'Revenue target (€), for revenue milestones'),
    f('Revenue Measure', 'select', 'Revenue measured as', ['Monthly revenue', 'Total revenue', 'Net profit']),
    f('Success Criteria', 'long', 'How I will know it is done'),
    f('Notes', 'long', 'Notes')
  ] },
  client: { ds: DS.clients, name: 'Client', fields: [
    f('Client', 'title', 'Client'),
    f('Status', 'status', 'Status', ['Lead', 'Active', 'Paused', 'Ended']),
    f('Company', 'text', 'Company'),
    f('Contact', 'email', 'Contact email'),
    f('Services', 'multi', 'Services', ['Development', 'Design', 'Consulting', 'Maintenance', 'Other']),
    f('Currency', 'select', 'Currency', CUR),
    f('Hourly Rate', 'number', 'Hourly rate'),
    f('Rate to EUR', 'number', 'Rate to EUR (non-EUR clients)'),
    f('Platform Fee (%)', 'number', 'Platform fee (%), e.g. 10 for Upwork'),
    f('VAT on Fee (%)', 'number', 'VAT on the platform fee (%), e.g. 23 in Portugal'),
    f('Hours per Week', 'number', 'Hours per week'),
    f('Monthly Retainer', 'number', 'Monthly retainer'),
    f('Contract Value', 'number', 'Contract value'),
    f('Start Date', 'date', 'Start date'),
    f('Notes', 'long', 'Notes')
  ] },
  tx: { ds: DS.transactions, name: 'Transaction', fields: [
    f('Transaction', 'title', 'Description'),
    f('Type', 'select', 'Type', ['Income', 'Expense', 'Savings Deposit', 'Savings Withdrawal']),
    f('Date', 'date', 'Date'),
    f('Amount', 'number', 'Amount'),
    f('Currency', 'select', 'Currency', CUR),
    f('Rate to EUR', 'number', 'Rate to EUR (non-EUR only)'),
    f('Category', 'select', 'Category', ['Freelance', 'Business Revenue', 'Other Income', 'Housing', 'Food', 'Transport', 'Utilities', 'Health', 'Subscriptions & Software', 'Business Costs', 'Taxes', 'Shopping', 'Leisure', 'Other']),
    f('Scope', 'select', 'Scope', ['Personal', 'Business']),
    f('Client', 'relation', 'Client (for income)', 'client'),
    f('Fund', 'relation', 'Fund (for savings)', 'fund'),
    f('Project', 'relation', 'Project', 'project'),
    f('Business', 'relation', 'Business', 'business'),
    f('Business Idea', 'relation', 'Business idea', 'idea'),
    f('Hours', 'number', 'Hours worked'),
    f('Recurring', 'select', 'Recurring', ['One-off', 'Recurring']),
    f('Notes', 'long', 'Notes')
  ] },
  fund: { ds: DS.funds, name: 'Fund', fields: [
    f('Fund', 'title', 'Fund'),
    f('Target (EUR)', 'number', 'Target (€)'),
    f('Target Date', 'date', 'Target date'),
    f('Notes', 'long', 'Notes')
  ] },
  business: { ds: DS.businesses, name: 'Business', fields: [
    f('Business', 'title', 'Business'),
    f('Status', 'status', 'Status', ['Idea', 'Validation', 'Active', 'Paused', 'Closed']),
    f('Business Model', 'select', 'Business model', ['Service', 'Physical product', 'Digital product', 'Subscription', 'Affiliate or marketplace', 'Other']),
    f('Main Objective', 'long', 'Main objective'),
    f('Description', 'long', 'Description'),
    f('Target Audience', 'long', 'Target audience'),
    f('Products and Services', 'long', 'Products and services'),
    f('KPIs', 'long', 'KPIs'),
    f('Launch Date', 'date', 'Launch date'),
    f('Website or Store', 'url', 'Website or store'),
    f('Notes', 'long', 'Notes')
  ] },
  idea: { ds: DS.ideas, name: 'Business idea', fields: [
    f('Idea', 'title', 'Idea'),
    f('Status', 'select', 'Status', ['Captured', 'Researching', 'Testing', 'Pursuing', 'Rejected']),
    f('Business Model', 'select', 'Business model', ['Service', 'Physical product', 'Digital product', 'Subscription', 'Affiliate or marketplace', 'Other']),
    f('Description', 'long', 'Description'),
    f('Problem It Solves', 'long', 'Problem it solves'),
    f('Target Audience', 'long', 'Target audience'),
    f('Competitors', 'long', 'Competitors'),
    f('Market Research', 'long', 'Business analysis and market research'),
    f('Risks', 'long', 'Risks'),
    f('Skills Required', 'long', 'Skills required'),
    f('Validation Steps', 'long', 'Validation steps'),
    f('Next Action', 'text', 'Next action'),
    f('Potential Monthly Revenue (EUR)', 'number', 'Potential monthly revenue (€)'),
    f('Startup Cost (EUR)', 'number', 'Startup cost (€)'),
    f('Time Needed (hours per week)', 'number', 'Time needed (hours / week)'),
    f('Income Potential', 'select', 'Income potential (1 to 5)', S5),
    f('FI Alignment', 'select', 'Fits financial independence (1 to 5)', S5),
    f('Simplicity', 'select', 'Simplicity (1 to 5)', S5),
    f('Low Startup Cost', 'select', 'Low startup cost (1 to 5)', S5),
    f('Low Time Investment', 'select', 'Low time needed (1 to 5)', S5),
    f('Market Opportunity', 'select', 'Market opportunity (1 to 5)', S5),
    f('Personal Interest', 'select', 'Personal interest (1 to 5)', S5),
    f('AI Conversation Links', 'long', 'AI conversation links (one per line)'),
    f('Notes', 'long', 'Notes')
  ] },
  vision: { ds: DS.vision, name: 'Vision card', fields: [
    f('Vision', 'title', 'Vision'),
    f('Section', 'select', 'Section', ['Financial independence', 'My own home', 'Business and entrepreneurship', 'Professional growth', 'Personal style and identity', 'Health and wellbeing', 'Experiences and lifestyle', 'Personal development and inner peace']),
    f('Type', 'select', 'Type', ['Image', 'Affirmation', 'Key goal', 'Milestone']),
    f('Status', 'select', 'Status', ['Active', 'Achieved', 'Someday']),
    f('Current 90-Day Vision', 'checkbox', 'Part of my current 90-day vision'),
    f('Goal', 'relation', 'Linked goal', 'goal'),
    f('Image', 'image', 'Image link (https)'),
    f('Affirmation', 'long', 'Affirmation'),
    f('Why It Matters', 'long', 'Why it matters')
  ] },
  knowledge: { ds: DS.knowledge, name: 'Library item', fields: [
    f('Resource', 'title', 'Name'),
    f('Type', 'select', 'Type', ['Claude conversation', 'ChatGPT conversation', 'AI analysis', 'Market research', 'Strategy document', 'Decision', 'Experiment', 'Lesson learned', 'Prompt', 'Workflow', 'SOP or checklist', 'Template', 'Tool or software', 'Website or document', 'Design inspiration', 'Book', 'Course', 'Article', 'Framework or mental model', 'Insight']),
    f('Status', 'status', 'Status', ['To review', 'Reviewing', 'Reviewed']),
    f('Usefulness', 'select', 'Usefulness', ['Essential', 'Useful', 'Maybe', 'Archive']),
    f('Topic', 'multi', 'Topics', ['Business strategy', 'Marketing', 'Sales', 'Shopify', 'Freelancing', 'Finance', 'Productivity', 'AI', 'Design', 'Mindset', 'Health']),
    f('Source URL', 'url', 'Link'),
    f('Project', 'relation', 'Project', 'project'),
    f('Goal', 'relation', 'Goal', 'goal'),
    f('Summary', 'long', 'Summary'),
    f('Key Takeaways', 'long', 'Key takeaways')
  ] },
  career: { ds: DS.career, name: 'Career entry', fields: [
    f('Entry', 'title', 'Entry'),
    f('Type', 'select', 'Type', ['Skill to develop', 'Portfolio piece', 'Case study', 'Achievement', 'Rate change', 'Income opportunity', 'Learning resource']),
    f('Status', 'status', 'Status', ['Idea', 'In progress', 'Done']),
    f('Priority', 'select', 'Priority', PRIO),
    f('Date', 'date', 'Date'),
    f('Goal', 'relation', 'Goal', 'goal'),
    f('Link', 'url', 'Link'),
    f('Notes', 'long', 'Notes')
  ] },
  admin: { ds: DS.admin, name: 'Admin item', fields: [
    f('Item', 'title', 'Item'),
    f('Type', 'select', 'Type', ['Shopping list', 'Document', 'Renewal or subscription', 'Useful information']),
    f('Category', 'select', 'Category', ['Housing', 'Health', 'Money and tax', 'Work and contracts', 'Travel', 'Identity and legal', 'Household', 'Other']),
    f('Cost (EUR)', 'number', 'Cost (€)'),
    f('Renewal or Expiry Date', 'date', 'Renewal or expiry date'),
    f('Got It', 'checkbox', 'Got it / done'),
    f('Link', 'url', 'Link'),
    f('Notes', 'long', 'Notes (never passwords, card or ID numbers)')
  ] },
  lifestyle: { ds: DS.lifestyle, name: 'Lifestyle item', fields: [
    f('Item', 'title', 'Item'),
    f('Type', 'select', 'Type', ['Outfit idea', 'Wardrobe item', 'Wishlist', 'Beauty and self-care', 'Maintenance']),
    f('Category', 'select', 'Category', ['Clothing', 'Shoes', 'Accessories', 'Skincare', 'Hair', 'Nails', 'Fragrance', 'Home', 'Health', 'Other']),
    f('Status', 'select', 'Status', ['Idea', 'Want', 'Own it', 'Bought or done', 'Passed']),
    f('Price (EUR)', 'number', 'Price (€)'),
    f('Next Due', 'date', 'Next due (upkeep)'),
    f('Repeat Every (days)', 'number', 'Repeat every (days)'),
    f('Season', 'select', 'Season', ['All year', 'Spring and summer', 'Autumn and winter']),
    f('Link', 'url', 'Link'),
    f('Image', 'image', 'Image link (https)'),
    f('Notes', 'long', 'Notes')
  ] },
  bucket: { ds: DS.bucket, name: 'Bucket list dream', fields: [
    f('Dream', 'title', 'Dream'),
    f('Status', 'select', 'Status', ['Someday', 'Planning', 'Booked', 'Done']),
    f('Category', 'select', 'Category', ['Travel', 'Adventure', 'Experience', 'Learning', 'Creative', 'Personal', 'Giving back']),
    f('Target Year', 'number', 'Target year'),
    f('Done Date', 'date', 'Done on'),
    f('Cost (EUR)', 'number', 'Cost (€)'),
    f('Image', 'image', 'Image link (https)'),
    f('Notes', 'long', 'Notes')
  ] },
  appt: { ds: DS.appts, name: 'Appointment', fields: [
    f('Appointment', 'title', 'What'),
    f('When', 'when', 'When'),
    f('Type', 'select', 'Personal or business', ['Personal', 'Business']),
    f('Kind', 'select', 'Kind', ['Meeting', 'Call', 'Appointment', 'Health', 'Social', 'Other']),
    f('With', 'text', 'With'),
    f('Location', 'text', 'Where'),
    f('Link', 'url', 'Video call or link'),
    f('Business', 'relation', 'Business', 'business'),
    f('Business Idea', 'relation', 'Business idea', 'idea'),
    f('Notes', 'long', 'Notes')
  ] },
  time: { ds: DS.time, name: 'Time entry', fields: [
    f('Hours', 'number', 'Hours'),
    f('Category', 'select', 'What kind of work', ['Client work', 'Business projects', 'Life OS', 'Claude skills', 'Learning', 'Admin', 'Other']),
    f('Date', 'date', 'Date'),
    f('Entry', 'title', 'What did you work on (optional)', null, { opt: true }),
    f('Timer', 'when', 'Timer start and end (set by the timer)', null, { opt: true }),
    f('Client', 'relation', 'Client', 'client'),
    f('Project', 'relation', 'Project', 'project'),
    f('Notes', 'long', 'Notes')
  ] },
  chore: { ds: DS.chores, name: 'Chore', fields: [
    f('Chore', 'select', 'Chore', ['Load or unload dishwasher', 'Set the table', 'Clean kitchen', 'Clean toilet', 'Clean living room', 'Clean stairs', 'Laundry', 'Other']),
    f('Count', 'number', 'How many times'),
    f('Date', 'date', 'Date'),
    f('Minutes', 'number', 'Minutes spent (optional)'),
    f('Entry', 'title', 'Label (optional)', null, { opt: true }),
    f('Notes', 'long', 'Notes')
  ] },
  lifelog: { ds: DS.lifelog, name: 'Life log entry', fields: [
    f('Entry', 'title', 'Entry'),
    f('Type', 'select', 'Type', ['Gratitude', 'Reflection', 'Insight', 'Milestone', 'Accomplishment', 'Lesson learned']),
    f('Date', 'date', 'Date'),
    f('Goal', 'relation', 'Linked goal', 'goal'),
    f('Notes', 'long', 'Notes')
  ] },
  routine: { ds: DS.routines, name: 'Routine', fields: [
    f('Routine', 'title', 'Routine'),
    f('Type', 'select', 'Type', ['Morning', 'Evening', 'Workday', 'Low-energy day', 'Reset day', 'Weekly reset']),
    f('Duration (min)', 'number', 'Duration (minutes)'),
    f('Energy Needed', 'select', 'Energy needed', ['Low', 'Medium', 'High']),
    f('When to Use', 'long', 'When to use and steps')
  ] },
  review: { ds: DS.reviews, name: 'Review', fields: [
    f('Review', 'title', 'Title'),
    f('Type', 'select', 'Type', ['Weekly', 'Monthly', 'Business monthly']),
    f('Period Start', 'date', 'Period start'),
    f('Completed', 'checkbox', 'Completed'),
    f('Wins', 'long', 'Wins'),
    f('What moved me forward', 'long', 'What moved me forward'),
    f('What to drop or postpone', 'long', 'What to drop or postpone'),
    f('Top 3 for next period', 'long', 'Top 3 for next period'),
    f('Energy (1-5)', 'number', 'Energy (1 to 5)'),
    f('Income (EUR)', 'number', 'Income (€, monthly)'),
    f('Expenses (EUR)', 'number', 'Expenses (€, monthly)')
  ] },
  scenario: { ds: DS.plan, name: 'Scenario', fixed: { Kind: { select: { name: 'Scenario' } } }, fields: [
    f('Name', 'title', 'Scenario name'),
    f('Monthly Income (EUR)', 'number', 'Monthly income (€)'),
    f('Monthly Spending (EUR)', 'number', 'Monthly spending (€)'),
    f('Plan', 'relation', 'Plan', 'plan')
  ] },
  daily: { ds: DS.daily, name: 'Day', fields: [
    f('Day', 'title', 'Day'),
    f('Date', 'date', 'Date'),
    f('Morning routine', 'checkbox', 'Morning routine'),
    f('Deep work block', 'checkbox', 'Deep work block'),
    f('Movement', 'checkbox', 'Movement'),
    f('Reading or learning', 'checkbox', 'Reading or learning'),
    f('Daily plan done', 'checkbox', 'Daily plan done'),
    f('Evening shutdown', 'checkbox', 'Evening shutdown'),
    f('Energy (1-5)', 'number', 'Energy (1 to 5)'),
    f('One win', 'long', 'One win')
  ] }
};

// What the browser gets: no database ids.
export function publicSchema() {
  const o = {};
  for (const k in SCHEMA) o[k] = { name: SCHEMA[k].name, fields: SCHEMA[k].fields };
  return o;
}
