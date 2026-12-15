import { DS, queryAll, prop, num, val } from './notion';
import { SCHEMA, publicSchema } from './schema';

// Short in-memory cache so quick page switches do not hit Notion every time.
// Any write clears it (see clearCache).
let cache = null;
let cacheAt = 0;
const TTL = 15000;
export function clearCache() { cache = null; cacheAt = 0; }

async function pool(jobs, size = 3) {
  const out = {};
  const keys = Object.keys(jobs);
  let i = 0;
  async function worker() {
    while (i < keys.length) {
      const k = keys[i++];
      out[k] = await jobs[k]();
    }
  }
  await Promise.all(Array.from({ length: size }, worker));
  return out;
}

function firstOfMonthMinus(n) {
  const d = new Date();
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - n, 1));
  return x.toISOString().slice(0, 10);
}

export async function loadAll() {
  if (cache && Date.now() - cacheAt < TTL) return cache;
  const r = await pool({
    goals: () => queryAll(DS.goals),
    milestones: () => queryAll(DS.milestones),
    projects: () => queryAll(DS.projects),
    tasks: () => queryAll(DS.tasks),
    clients: () => queryAll(DS.clients),
    funds: () => queryAll(DS.funds),
    transactions: () => queryAll(DS.transactions, {
      filter: { property: 'Date', date: { on_or_after: firstOfMonthMinus(6) } },
      sorts: [{ property: 'Date', direction: 'descending' }]
    }),
    plan: () => queryAll(DS.plan),
    ideas: () => queryAll(DS.ideas),
    vision: () => queryAll(DS.vision),
    daily: () => queryAll(DS.daily, { sorts: [{ property: 'Date', direction: 'descending' }], page_size: 42 }, 42),
    routines: () => queryAll(DS.routines),
    lifelog: () => queryAll(DS.lifelog, { sorts: [{ property: 'Date', direction: 'descending' }], page_size: 30 }, 30),
    lifestyle: () => queryAll(DS.lifestyle),
    admin: () => queryAll(DS.admin),
    knowledge: () => queryAll(DS.knowledge, { sorts: [{ timestamp: 'created_time', direction: 'descending' }] }),
    career: () => queryAll(DS.career),
    reviews: () => queryAll(DS.reviews, { sorts: [{ property: 'Period Start', direction: 'descending' }], page_size: 12 }, 12),
    // Optional: an older workspace without the Businesses database still loads.
    businesses: () => queryAll(DS.businesses).catch(() => []),
    bucket: () => queryAll(DS.bucket).catch(() => []),
    appts: () => queryAll(DS.appts).catch(() => []),
    time: () => queryAll(DS.time, { filter: { property: 'Date', date: { on_or_after: firstOfMonthMinus(3) } } }).catch(() => []),
    chores: () => queryAll(DS.chores, { filter: { property: 'Date', date: { on_or_after: firstOfMonthMinus(2) } } }).catch(() => [])
  });
  const https = (u) => (typeof u === 'string' && /^https:\/\//.test(u) ? u : null);

  const goals = r.goals.map((p) => ({
    id: p.id,
    title: prop(p, 'Goal') || 'Untitled goal',
    type: prop(p, 'Goal Type'),
    status: prop(p, 'Status'),
    area: prop(p, 'Life Area'),
    priority: prop(p, 'Priority'),
    progress: num(p, 'Progress %'),
    subProgress: num(p, 'Sub-goal Progress'),
    parentIds: prop(p, 'Parent Goal') || [],
    businessIds: prop(p, 'Business') || [],
    ideaIds: prop(p, 'Business Idea') || [],
    target: prop(p, 'Target Date'),
    start: prop(p, 'Start Date'),
    moneyTarget: num(p, 'Money Target (EUR)'),
    moneyCounts: prop(p, 'Money Counts'),
    moneyAdjust: num(p, 'Money Adjustment (EUR)'),
    countdown: prop(p, 'Countdown'),
    nextAction: prop(p, 'Next Action')
  }));
  const milestones = r.milestones.map((p) => ({
    id: p.id,
    title: prop(p, 'Milestone') || 'Untitled milestone',
    status: prop(p, 'Status'),
    goalIds: prop(p, 'Goal') || [],
    progress: num(p, 'Progress %'),
    target: prop(p, 'Target Date'),
    businessIds: prop(p, 'Business') || [],
    ideaIds: prop(p, 'Business Idea') || [],
    revTarget: num(p, 'Revenue Target (EUR)'),
    revMeasure: prop(p, 'Revenue Measure')
  }));
  const projects = r.projects.map((p) => ({
    id: p.id,
    name: prop(p, 'Project') || 'Untitled project',
    status: prop(p, 'Status'),
    priority: prop(p, 'Priority'),
    area: prop(p, 'Life Area'),
    progress: num(p, 'Progress %'),
    milestoneIds: prop(p, 'Milestone') || [],
    clientIds: prop(p, 'Client') || [],
    businessIds: prop(p, 'Business') || [],
    ideaIds: prop(p, 'Business Idea') || [],
    deadline: prop(p, 'Deadline'),
    atRisk: prop(p, 'At Risk'),
    nextAction: prop(p, 'Next Action')
  }));
  const tasks = r.tasks.map((p) => ({
    id: p.id,
    title: prop(p, 'Task') || 'Untitled task',
    status: prop(p, 'Status'),
    due: prop(p, 'Due Date'),
    priority: prop(p, 'Priority'),
    area: prop(p, 'Life Area'),
    top3: !!prop(p, 'Top 3 Today'),
    projectIds: prop(p, 'Project') || [],
    clientIds: prop(p, 'Client') || [],
    businessIds: prop(p, 'Business') || [],
    ideaIds: prop(p, 'Business Idea') || []
  }));
  const clients = r.clients.map((p) => ({
    id: p.id,
    name: prop(p, 'Client') || 'Untitled client',
    status: prop(p, 'Status'),
    rate: num(p, 'Hourly Rate'),
    currency: prop(p, 'Currency'),
    rateToEur: num(p, 'Rate to EUR'),
    fee: num(p, 'Platform Fee (%)'),
    feeVat: num(p, 'VAT on Fee (%)'),
    hoursPerWeek: num(p, 'Hours per Week'),
    retainer: num(p, 'Monthly Retainer'),
    expected: num(p, 'Expected Monthly Revenue (EUR)'),
    avgRate: num(p, 'Average Hourly Rate (EUR)'),
    revenue: num(p, 'Revenue (EUR)'),
    hoursWorked: num(p, 'Hours Worked')
  }));
  const funds = r.funds.map((p) => ({
    id: p.id,
    name: prop(p, 'Fund') || 'Fund',
    saved: num(p, 'Saved (EUR)'),
    target: num(p, 'Target (EUR)'),
    remaining: num(p, 'Remaining (EUR)'),
    progress: num(p, 'Progress %'),
    monthlyNeeded: num(p, 'Monthly Needed (EUR)'),
    targetDate: prop(p, 'Target Date')
  }));
  const tx = r.transactions.map((p) => ({
    id: p.id,
    title: prop(p, 'Transaction') || '',
    date: prop(p, 'Date'),
    type: prop(p, 'Type'),
    category: prop(p, 'Category'),
    scope: prop(p, 'Scope'),
    amount: num(p, 'Amount'),
    currency: prop(p, 'Currency'),
    eur: num(p, 'Amount EUR'),
    income: num(p, 'Income EUR'),
    expense: num(p, 'Expense EUR'),
    savings: num(p, 'Savings EUR'),
    hours: num(p, 'Hours'),
    clientIds: prop(p, 'Client') || [],
    fundIds: prop(p, 'Fund') || [],
    businessIds: prop(p, 'Business') || [],
    ideaIds: prop(p, 'Business Idea') || [],
    projectIds: prop(p, 'Project') || []
  }));
  const planRows = r.plan.map((p) => ({
    id: p.id,
    name: prop(p, 'Name') || '',
    kind: prop(p, 'Kind'),
    rent: num(p, 'Rent'), utilities: num(p, 'Utilities'), food: num(p, 'Food'), transport: num(p, 'Transport'), other: num(p, 'Other Essentials'),
    deposit: num(p, 'Deposit'), furniture: num(p, 'Furniture & Essentials'), moving: num(p, 'Moving Costs'), emMonths: num(p, 'Emergency Fund (months)'),
    targetDate: prop(p, 'Target Move-Out Date'),
    cost: num(p, 'Monthly Cost of Living'), upfront: num(p, 'Upfront Costs'), emTarget: num(p, 'Emergency Fund Target'),
    total: num(p, 'Total Needed'), saved: num(p, 'Total Saved'), remaining: num(p, 'Remaining Needed'), progress: num(p, 'Progress %'),
    reqSavings: num(p, 'Required Monthly Savings'), reqIncome: num(p, 'Required Monthly Income'),
    projected: prop(p, 'Projected Date'), timeline: prop(p, 'Timeline'),
    income: num(p, 'Monthly Income (EUR)'), spending: num(p, 'Monthly Spending (EUR)'), savings: num(p, 'Monthly Savings (EUR)')
  }));
  const plan = planRows.find((x) => x.kind === 'Plan') || null;
  const scenarios = planRows.filter((x) => x.kind === 'Scenario');
  const ideas = r.ideas.map((p) => ({
    id: p.id,
    name: prop(p, 'Idea') || 'Untitled idea',
    model: prop(p, 'Business Model'),
    status: prop(p, 'Status'),
    revenue: num(p, 'Potential Monthly Revenue (EUR)'),
    revenueTotal: num(p, 'Revenue (EUR)'),
    startup: num(p, 'Startup Cost (EUR)'),
    hours: num(p, 'Time Needed (hours per week)'),
    income: num(p, 'Income Potential'), fi: num(p, 'FI Alignment'), simplicity: num(p, 'Simplicity'),
    lowCost: num(p, 'Low Startup Cost'), lowTime: num(p, 'Low Time Investment'), market: num(p, 'Market Opportunity'), interest: num(p, 'Personal Interest'),
    score: num(p, 'Priority Score'),
    verdict: prop(p, 'Verdict'),
    risk: prop(p, 'Distraction Risk'),
    nextAction: prop(p, 'Next Action')
  }));
  const businesses = r.businesses.map((p) => ({
    id: p.id,
    name: prop(p, 'Business') || 'Untitled business',
    status: prop(p, 'Status'),
    model: prop(p, 'Business Model'),
    objective: prop(p, 'Main Objective'),
    revenueTotal: num(p, 'Revenue (EUR)'),
    expenses: num(p, 'Expenses (EUR)'),
    profit: num(p, 'Profit (EUR)'),
    launch: prop(p, 'Launch Date'),
    url: https(prop(p, 'Website or Store'))
  }));
  const bucket = r.bucket.map((p) => ({
    id: p.id, dream: prop(p, 'Dream') || 'Untitled dream', status: prop(p, 'Status') || 'Someday', category: prop(p, 'Category'),
    year: num(p, 'Target Year'), doneDate: prop(p, 'Done Date'), cost: num(p, 'Cost (EUR)'), notes: prop(p, 'Notes'),
    images: (prop(p, 'Image') || []).filter((u) => /^https:\/\//.test(u))
  }));
  const appts = r.appts.map((p) => {
    const w = p.properties.When && p.properties.When.date;
    return {
      id: p.id, title: prop(p, 'Appointment') || 'Appointment', start: w ? w.start : null, end: w ? w.end : null,
      timed: !!(w && /T/.test(w.start)), type: prop(p, 'Type') || 'Personal', kind: prop(p, 'Kind'), with: prop(p, 'With'),
      location: prop(p, 'Location'), link: https(prop(p, 'Link')), businessIds: prop(p, 'Business') || [], ideaIds: prop(p, 'Business Idea') || []
    };
  }).filter((a) => a.start).sort((a, b) => new Date(a.start) - new Date(b.start));
  const time = r.time.map((p) => {
    const tw = p.properties.Timer && p.properties.Timer.date;
    return {
      id: p.id, title: prop(p, 'Entry') || '', date: prop(p, 'Date'), hours: num(p, 'Hours') || 0, category: prop(p, 'Category') || 'Other',
      clientIds: prop(p, 'Client') || [], projectIds: prop(p, 'Project') || [],
      timerStart: tw ? tw.start : null, timerEnd: tw ? tw.end : null
    };
  }).filter((t) => t.date && (t.hours > 0 || (t.timerStart && !t.timerEnd)));
  const chores = r.chores.map((p) => ({
    id: p.id, chore: prop(p, 'Chore') || 'Other', date: (prop(p, 'Date') || '').slice(0, 10), count: num(p, 'Count') || 0, minutes: num(p, 'Minutes') || 0
  })).filter((c) => c.date && (c.count > 0 || c.minutes > 0));
  const vision = r.vision.map((p) => ({
    id: p.id,
    title: prop(p, 'Vision') || '',
    section: prop(p, 'Section'),
    type: prop(p, 'Type'),
    status: prop(p, 'Status'),
    affirmation: prop(p, 'Affirmation'),
    why: prop(p, 'Why It Matters'),
    current: !!prop(p, 'Current 90-Day Vision'),
    goalProgress: num(p, 'Goal Progress'),
    images: (prop(p, 'Image') || []).filter((u) => /^https:\/\//.test(u))
  }));

  const HABITS = ['Morning routine', 'Deep work block', 'Movement', 'Reading or learning', 'Daily plan done', 'Evening shutdown'];
  const daily = r.daily.map((p) => {
    const h = {};
    HABITS.forEach((k) => { h[k] = !!prop(p, k); });
    return { id: p.id, date: prop(p, 'Date'), habits: h, energy: num(p, 'Energy (1-5)'), win: prop(p, 'One win'), score: num(p, 'Habit Score %') };
  });
  const routines = r.routines.map((p) => ({
    id: p.id, name: prop(p, 'Routine') || 'Routine', type: prop(p, 'Type'), minutes: num(p, 'Duration (min)'), energy: prop(p, 'Energy Needed'), when: prop(p, 'When to Use')
  }));
  const lifelog = r.lifelog.map((p) => ({ id: p.id, entry: prop(p, 'Entry') || '', type: prop(p, 'Type'), date: prop(p, 'Date') || (p.created_time || '').slice(0, 10), notes: prop(p, 'Notes') }));
  const lifestyle = r.lifestyle.map((p) => ({
    id: p.id, item: prop(p, 'Item') || '', type: prop(p, 'Type'), category: prop(p, 'Category'), status: prop(p, 'Status'), price: num(p, 'Price (EUR)'),
    nextDue: prop(p, 'Next Due'), repeat: num(p, 'Repeat Every (days)'), link: https(prop(p, 'Link')), season: prop(p, 'Season'),
    images: (prop(p, 'Image') || []).filter((u) => /^https:\/\//.test(u))
  }));
  const admin = r.admin.map((p) => ({
    id: p.id, item: prop(p, 'Item') || '', type: prop(p, 'Type'), category: prop(p, 'Category'), cost: num(p, 'Cost (EUR)'),
    date: prop(p, 'Renewal or Expiry Date'), gotIt: !!prop(p, 'Got It'), link: https(prop(p, 'Link')), notes: prop(p, 'Notes'), hasFile: (prop(p, 'File') || []).length > 0
  }));
  const knowledge = r.knowledge.map((p) => ({
    id: p.id, title: prop(p, 'Resource') || 'Untitled', type: prop(p, 'Type'), topics: prop(p, 'Topic') || [], status: prop(p, 'Status'),
    usefulness: prop(p, 'Usefulness'), summary: prop(p, 'Summary'), takeaways: prop(p, 'Key Takeaways'), url: https(prop(p, 'Source URL')),
    added: (prop(p, 'Date Added') || '').slice(0, 10), projectIds: prop(p, 'Project') || [], goalIds: prop(p, 'Goal') || []
  }));
  const career = r.career.map((p) => ({
    id: p.id, entry: prop(p, 'Entry') || '', type: prop(p, 'Type'), status: prop(p, 'Status'), priority: prop(p, 'Priority'), date: prop(p, 'Date'), link: https(prop(p, 'Link')), notes: prop(p, 'Notes')
  }));
  const reviews = r.reviews.map((p) => ({
    id: p.id, title: prop(p, 'Review') || '', type: prop(p, 'Type'), start: prop(p, 'Period Start'), done: !!prop(p, 'Completed'),
    wins: prop(p, 'Wins'), forward: prop(p, 'What moved me forward'), drop: prop(p, 'What to drop or postpone'), top3: prop(p, 'Top 3 for next period'),
    energy: num(p, 'Energy (1-5)'), savingsRate: num(p, 'Savings Rate %')
  }));

  // Raw editable values for every record, keyed by page id, for the edit forms.
  const records = {};
  const addRecs = (ent, pages) => pages.forEach((p) => {
    const fv = {};
    SCHEMA[ent].fields.forEach((fd) => {
      let v = val(p.properties[fd.p]);
      if (fd.k === 'image') v = (v || [])[0] || '';
      if (fd.k === 'relation') v = v || [];
      if (fd.k === 'multi') v = v || [];
      if (fd.k === 'when') { const d = p.properties[fd.p] && p.properties[fd.p].date; v = d ? { start: d.start, end: d.end || '' } : { start: '', end: '' }; }
      if (v === null || v === undefined) v = fd.k === 'checkbox' ? false : '';
      fv[fd.p] = v;
    });
    records[p.id] = { e: ent, f: fv };
  });
  addRecs('goal', r.goals); addRecs('milestone', r.milestones); addRecs('project', r.projects); addRecs('task', r.tasks);
  addRecs('client', r.clients); addRecs('fund', r.funds); addRecs('tx', r.transactions); addRecs('idea', r.ideas);
  addRecs('vision', r.vision); addRecs('daily', r.daily); addRecs('routine', r.routines); addRecs('lifelog', r.lifelog);
  addRecs('lifestyle', r.lifestyle); addRecs('admin', r.admin); addRecs('knowledge', r.knowledge); addRecs('career', r.career);
  addRecs('review', r.reviews); addRecs('business', r.businesses); addRecs('bucket', r.bucket); addRecs('appt', r.appts); addRecs('time', r.time); addRecs('chore', r.chores); addRecs('scenario', r.plan.filter((p) => prop(p, 'Kind') === 'Scenario'));

  cache = { loadedAt: new Date().toISOString(), goals, milestones, projects, tasks, clients, funds, tx, plan, scenarios, ideas, businesses, bucket, appts, time, chores, vision, daily, routines, lifelog, lifestyle, admin, knowledge, career, reviews, records, schema: publicSchema() };
  cacheAt = Date.now();
  return cache;
}
