import { NextResponse } from 'next/server';
import { DS, W, createPage, updatePage } from '../../../lib/notion';
import { clearCache } from '../../../lib/data';

export const dynamic = 'force-dynamic';

const id = (v) => (typeof v === 'string' && /^[0-9a-f-]{32,36}$/i.test(v) ? v : null);
const str = (v, max = 300) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const n = (v) => (v === '' || v === null || v === undefined || isNaN(Number(v)) ? null : Number(v));
const oneOf = (v, list) => (list.includes(v) ? v : null);
const today = () => new Date().toISOString().slice(0, 10);
const isoDate = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);

const TX_TYPES = ['Income', 'Expense', 'Savings Deposit', 'Savings Withdrawal'];
const TX_CATS = ['Freelance', 'Business Revenue', 'Other Income', 'Housing', 'Food', 'Transport', 'Utilities', 'Health', 'Subscriptions & Software', 'Business Costs', 'Taxes', 'Shopping', 'Leisure', 'Other'];
const CUR = ['EUR', 'USD', 'Other'];
const PRIOS = ['High', 'Medium', 'Low'];
const CLIENT_STATUS = ['Lead', 'Active', 'Paused', 'Ended'];
const PROJECT_STATUS = ['Planning', 'Active', 'Blocked', 'Done'];
const AREAS = ['Financial Independence', 'Home & Moving Out', 'Freelance Career', 'Business', 'Learning & Skills', 'Personal Life', 'Wellbeing', 'Brand'];
const IDEA_STATUS = ['Captured', 'Researching', 'Testing', 'Pursuing', 'Rejected'];
const MODELS = ['Service', 'Physical product', 'Digital product', 'Subscription', 'Affiliate or marketplace', 'Other'];
const SCORE = (v) => { const x = Math.round(Number(v)); return x >= 1 && x <= 5 ? String(x) : null; };
const PLAN_FIELDS = {
  rent: 'Rent', utilities: 'Utilities', food: 'Food', transport: 'Transport', other: 'Other Essentials',
  deposit: 'Deposit', furniture: 'Furniture & Essentials', moving: 'Moving Costs', emMonths: 'Emergency Fund (months)'
};

async function handle(a) {
  switch (a.type) {
    case 'toggleTask': {
      const pid = id(a.id); if (!pid) throw bad('Unknown task');
      return updatePage(pid, { Status: W.status(a.done ? 'Done' : 'Not Started'), 'Completion Date': W.date(a.done ? today() : null) });
    }
    case 'createTask': {
      const title = str(a.title); if (!title) throw bad('A task needs a name');
      const props = { Task: W.title(title), Status: W.status('Not Started') };
      if (isoDate(a.due)) props['Due Date'] = W.date(a.due);
      if (oneOf(a.priority, PRIOS)) props.Priority = W.select(a.priority);
      if (id(a.projectId)) props.Project = W.relation([a.projectId]);
      return createPage(DS.tasks, props);
    }
    case 'createTx': {
      const title = str(a.title); const type = oneOf(a.txType, TX_TYPES); const amount = n(a.amount);
      if (!title || !type || amount === null || amount < 0) throw bad('Fill in a description, a type and an amount');
      const cur = oneOf(a.currency, CUR) || 'EUR';
      const props = { Transaction: W.title(title), Type: W.select(type), Amount: W.number(amount), Currency: W.select(cur), Date: W.date(isoDate(a.date) || today()) };
      if (cur !== 'EUR' && n(a.rate)) props['Rate to EUR'] = W.number(n(a.rate));
      if (oneOf(a.category, TX_CATS)) props.Category = W.select(a.category);
      if (oneOf(a.scope, ['Personal', 'Business'])) props.Scope = W.select(a.scope);
      if (id(a.clientId)) props.Client = W.relation([a.clientId]);
      if (id(a.fundId)) props.Fund = W.relation([a.fundId]);
      if (n(a.hours) !== null) props.Hours = W.number(n(a.hours));
      return createPage(DS.transactions, props);
    }
    case 'createClient': {
      const name = str(a.name); if (!name) throw bad('A client needs a name');
      const cur = oneOf(a.currency, CUR) || 'EUR';
      const props = { Client: W.title(name), Status: W.status(oneOf(a.status, CLIENT_STATUS) || 'Lead'), Currency: W.select(cur) };
      if (n(a.rate) !== null) props['Hourly Rate'] = W.number(n(a.rate));
      if (n(a.hoursPerWeek) !== null) props['Hours per Week'] = W.number(n(a.hoursPerWeek));
      if (n(a.retainer) !== null) props['Monthly Retainer'] = W.number(n(a.retainer));
      if (cur !== 'EUR' && n(a.rateToEur)) props['Rate to EUR'] = W.number(n(a.rateToEur));
      return createPage(DS.clients, props);
    }
    case 'clientStatus': {
      const pid = id(a.id); const s = oneOf(a.status, CLIENT_STATUS); if (!pid || !s) throw bad('Unknown client or status');
      return updatePage(pid, { Status: W.status(s) });
    }
    case 'createProject': {
      const name = str(a.name); if (!name) throw bad('A project needs a name');
      const props = { Project: W.title(name), Status: W.status(oneOf(a.status, PROJECT_STATUS) || 'Planning') };
      if (oneOf(a.area, AREAS)) props['Life Area'] = W.select(a.area);
      if (id(a.milestoneId)) props.Milestone = W.relation([a.milestoneId]);
      if (isoDate(a.deadline)) props.Deadline = W.date(a.deadline);
      return createPage(DS.projects, props);
    }
    case 'createIdea': {
      const name = str(a.name); if (!name) throw bad('An idea needs a name');
      const props = { Idea: W.title(name), Status: W.select(oneOf(a.status, IDEA_STATUS) || 'Captured') };
      if (oneOf(a.model, MODELS)) props['Business Model'] = W.select(a.model);
      const scores = { income: 'Income Potential', fi: 'FI Alignment', simplicity: 'Simplicity', lowCost: 'Low Startup Cost', lowTime: 'Low Time Investment', market: 'Market Opportunity', interest: 'Personal Interest' };
      for (const k in scores) if (SCORE(a[k])) props[scores[k]] = W.select(SCORE(a[k]));
      if (n(a.revenue) !== null) props['Potential Monthly Revenue (EUR)'] = W.number(n(a.revenue));
      return createPage(DS.ideas, props);
    }
    case 'ideaStatus': {
      const pid = id(a.id); const s = oneOf(a.status, IDEA_STATUS); if (!pid || !s) throw bad('Unknown idea or status');
      return updatePage(pid, { Status: W.select(s) });
    }
    case 'ideaRevenue': {
      const pid = id(a.id); const v = n(a.revenue); if (!pid || v === null) throw bad('Unknown idea or amount');
      return updatePage(pid, { 'Potential Monthly Revenue (EUR)': W.number(Math.max(0, Math.round(v))) });
    }
    case 'planField': {
      const pid = id(a.id); const prop = PLAN_FIELDS[a.field]; const v = n(a.value);
      if (!pid || !prop) throw bad('Unknown plan field');
      return updatePage(pid, { [prop]: W.number(v === null ? null : Math.max(0, v)) });
    }
    case 'planTargetDate': {
      const pid = id(a.id); if (!pid) throw bad('Unknown plan');
      return updatePage(pid, { 'Target Move-Out Date': W.date(isoDate(a.value)) });
    }
    default:
      throw bad('Unknown action');
  }
}

function bad(msg) { const e = new Error(msg); e.status = 400; return e; }

export async function POST(req) {
  let body;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Bad request' }, { status: 400 }); }
  try {
    await handle(body || {});
    clearCache();
    return NextResponse.json({ ok: true });
  } catch (e) {
    const status = e.status === 400 ? 400 : 502;
    const msg = e.status === 400 ? e.message
      : e.code === 'validation_error' ? 'Notion did not accept that: ' + e.message
      : e.message || 'Could not save to Notion';
    return NextResponse.json({ error: msg }, { status });
  }
}
