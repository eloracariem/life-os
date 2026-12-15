import { NextResponse } from 'next/server';
import { DS, W, createPage, updatePage, trashPage } from '../../../lib/notion';
import { SCHEMA } from '../../../lib/schema';
import { clearCache } from '../../../lib/data';

export const dynamic = 'force-dynamic';

const id = (v) => (typeof v === 'string' && /^[0-9a-f-]{32,36}$/i.test(v) ? v : null);
const str = (v, max = 300) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const n = (v) => (v === '' || v === null || v === undefined || isNaN(Number(v)) ? null : Number(v));
const oneOf = (v, list) => (list.includes(v) ? v : null);
const today = () => new Date().toISOString().slice(0, 10);
// Date with a time and UTC offset, as the browser sends it (2026-12-05T14:30:00+01:00).
const isoWhen = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2}))?$/.test(v) ? v : null);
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
const HABITS = { morning: 'Morning routine', deep: 'Deep work block', movement: 'Movement', reading: 'Reading or learning', plan: 'Daily plan done', shutdown: 'Evening shutdown' };
const LIFELOG_TYPES = ['Gratitude', 'Reflection', 'Insight', 'Milestone', 'Accomplishment', 'Lesson learned'];
const K_TYPES = ['Claude conversation', 'ChatGPT conversation', 'AI analysis', 'Market research', 'Strategy document', 'Decision', 'Experiment', 'Lesson learned', 'Prompt', 'Workflow', 'SOP or checklist', 'Template', 'Tool or software', 'Website or document', 'Design inspiration', 'Book', 'Course', 'Article', 'Framework or mental model', 'Insight'];
const K_TOPICS = ['Business strategy', 'Marketing', 'Sales', 'Shopify', 'Freelancing', 'Finance', 'Productivity', 'AI', 'Design', 'Mindset', 'Health'];
const K_STATUS = ['To review', 'Reviewing', 'Reviewed'];
const USEFUL = ['Essential', 'Useful', 'Maybe', 'Archive'];
const CAREER_TYPES = ['Skill to develop', 'Portfolio piece', 'Case study', 'Achievement', 'Rate change', 'Income opportunity', 'Learning resource'];
const CAREER_STATUS = ['Idea', 'In progress', 'Done'];
const ADMIN_TYPES = ['Shopping list', 'Document', 'Renewal or subscription', 'Useful information'];
const ADMIN_CATS = ['Housing', 'Health', 'Money and tax', 'Work and contracts', 'Travel', 'Identity and legal', 'Household', 'Other'];
const httpsUrl = (v) => (typeof v === 'string' && /^https?:\/\/\S+$/.test(v.trim()) ? v.trim().slice(0, 1900) : null);
const dayTitle = (iso) => { const d = new Date(iso + 'T12:00:00Z'); return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); };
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
    case 'daily': {
      const date = isoDate(a.date) || today();
      const props = {};
      if (HABITS[a.field]) props[HABITS[a.field]] = W.checkbox(!!a.value);
      else if (a.field === 'energy') { const e = n(a.value); props['Energy (1-5)'] = W.number(e === null ? null : Math.max(1, Math.min(5, Math.round(e)))); }
      else if (a.field === 'win') props['One win'] = W.text(str(a.value, 500));
      else throw bad('Unknown habit');
      if (id(a.id)) return updatePage(a.id, props);
      return createPage(DS.daily, { Day: W.title(dayTitle(date)), Date: W.date(date), ...props });
    }
    case 'createLifeLog': {
      const entry = str(a.entry, 500); if (!entry) throw bad('Write a line first');
      const props = { Entry: W.title(entry), Date: W.date(isoDate(a.date) || today()) };
      if (oneOf(a.logType, LIFELOG_TYPES)) props.Type = W.select(a.logType);
      if (str(a.notes)) props.Notes = W.text(str(a.notes, 1500));
      return createPage(DS.lifelog, props);
    }
    case 'createReview': {
      const start = isoDate(a.start) || today();
      const kind = oneOf(a.reviewType, ['Weekly', 'Monthly', 'Business monthly']) || 'Weekly';
      const props = { Review: W.title(kind + ' review · ' + dayTitle(start)), Type: W.select(kind), 'Period Start': W.date(start), Completed: W.checkbox(true) };
      if (str(a.wins)) props.Wins = W.text(str(a.wins, 1500));
      if (str(a.forward)) props['What moved me forward'] = W.text(str(a.forward, 1500));
      if (str(a.drop)) props['What to drop or postpone'] = W.text(str(a.drop, 1500));
      if (str(a.top3)) props['Top 3 for next period'] = W.text(str(a.top3, 1500));
      if (n(a.energy) !== null) props['Energy (1-5)'] = W.number(Math.max(1, Math.min(5, Math.round(n(a.energy)))));
      if (n(a.income) !== null) props['Income (EUR)'] = W.number(n(a.income));
      if (n(a.expenses) !== null) props['Expenses (EUR)'] = W.number(n(a.expenses));
      return createPage(DS.reviews, props);
    }
    case 'createKnowledge': {
      const title = str(a.title); if (!title) throw bad('Give it a name');
      const props = { Resource: W.title(title), Status: W.status(oneOf(a.status, K_STATUS) || 'To review') };
      if (oneOf(a.kType, K_TYPES)) props.Type = W.select(a.kType);
      const topics = (Array.isArray(a.topics) ? a.topics : [a.topic]).filter((t) => K_TOPICS.includes(t));
      if (topics.length) props.Topic = W.multi(topics);
      if (oneOf(a.usefulness, USEFUL)) props.Usefulness = W.select(a.usefulness);
      if (httpsUrl(a.url)) props['Source URL'] = W.url(httpsUrl(a.url));
      if (str(a.summary)) props.Summary = W.text(str(a.summary, 1900));
      if (str(a.takeaways)) props['Key Takeaways'] = W.text(str(a.takeaways, 1900));
      return createPage(DS.knowledge, props);
    }
    case 'knowledgeStatus': {
      const pid = id(a.id); const s = oneOf(a.status, K_STATUS); if (!pid || !s) throw bad('Unknown item or status');
      return updatePage(pid, { Status: W.status(s) });
    }
    case 'createCareer': {
      const entry = str(a.entry); if (!entry) throw bad('Give it a name');
      const props = { Entry: W.title(entry), Status: W.status(oneOf(a.status, CAREER_STATUS) || 'Idea') };
      if (oneOf(a.careerType, CAREER_TYPES)) props.Type = W.select(a.careerType);
      if (oneOf(a.priority, PRIOS)) props.Priority = W.select(a.priority);
      if (isoDate(a.date)) props.Date = W.date(a.date);
      if (httpsUrl(a.link)) props.Link = W.url(httpsUrl(a.link));
      if (str(a.notes)) props.Notes = W.text(str(a.notes, 1500));
      return createPage(DS.career, props);
    }
    case 'careerStatus': {
      const pid = id(a.id); const s = oneOf(a.status, CAREER_STATUS); if (!pid || !s) throw bad('Unknown entry or status');
      return updatePage(pid, { Status: W.status(s) });
    }
    case 'createAdmin': {
      const item = str(a.item); if (!item) throw bad('Give it a name');
      const props = { Item: W.title(item) };
      if (oneOf(a.adminType, ADMIN_TYPES)) props.Type = W.select(a.adminType);
      if (oneOf(a.category, ADMIN_CATS)) props.Category = W.select(a.category);
      if (n(a.cost) !== null) props['Cost (EUR)'] = W.number(n(a.cost));
      if (isoDate(a.date)) props['Renewal or Expiry Date'] = W.date(a.date);
      if (httpsUrl(a.link)) props.Link = W.url(httpsUrl(a.link));
      if (str(a.notes)) props.Notes = W.text(str(a.notes, 1500));
      return createPage(DS.admin, props);
    }
    case 'adminGotIt': {
      const pid = id(a.id); if (!pid) throw bad('Unknown item');
      return updatePage(pid, { 'Got It': W.checkbox(!!a.value) });
    }
    case 'maintenanceDone': {
      const pid = id(a.id); const days = n(a.repeat); if (!pid || !days || days <= 0) throw bad('This item has no repeat interval');
      const d = new Date(); d.setUTCDate(d.getUTCDate() + Math.round(days));
      return updatePage(pid, { 'Next Due': W.date(d.toISOString().slice(0, 10)) });
    }
    case 'save': {
      const sc = SCHEMA[a.entity]; if (!sc) throw bad('Unknown record type');
      const values = a.values && typeof a.values === 'object' ? a.values : {};
      const props = buildProps(sc, values);
      if (a.id) {
        const pid = id(a.id); if (!pid) throw bad('Unknown record');
        if (!Object.keys(props).length) return null;
        return updatePage(pid, props);
      }
      const titleField = sc.fields.find((fd) => fd.k === 'title');
      if (!props[titleField.p]) throw bad(titleField.l + ' is required');
      return createPage(sc.ds, { ...(sc.fixed || {}), ...props });
    }
    case 'createPlan': {
      return createPage(DS.plan, { Name: W.title('My moving-out plan'), Kind: W.select('Plan') });
    }
    case 'delete': {
      if (!SCHEMA[a.entity]) throw bad('Unknown record type');
      const pid = id(a.id); if (!pid) throw bad('Unknown record');
      return trashPage(pid);
    }
    default:
      throw bad('Unknown action');
  }
}

// Turn submitted form values into Notion properties, allowing only fields and
// options defined in lib/schema.js.
function buildProps(sc, values) {
  const props = {};
  for (const fd of sc.fields) {
    if (!(fd.p in values)) continue;
    const v = values[fd.p];
    switch (fd.k) {
      case 'title': { const t = str(v, 1900); if (t) props[fd.p] = W.title(t); else throw bad(fd.l + ' cannot be empty'); break; }
      case 'text': props[fd.p] = W.text(str(v, 1900)); break;
      case 'long': props[fd.p] = W.long(typeof v === 'string' ? v : ''); break;
      case 'number': props[fd.p] = W.number(n(v)); break;
      case 'date': props[fd.p] = W.date(isoDate(v)); break;
      case 'when': { const o = v && typeof v === 'object' ? v : {}; const st = isoWhen(o.start); const en = st ? isoWhen(o.end) : null; props[fd.p] = W.when(st, en && new Date(en) > new Date(st) ? en : null); break; }
      case 'select': props[fd.p] = W.select(fd.o.includes(v) ? v : null); break;
      case 'status': if (fd.o.includes(v)) props[fd.p] = W.status(v); break;
      case 'checkbox': props[fd.p] = W.checkbox(v === true || v === 'true' || v === 'on'); break;
      case 'relation': { const ids = (Array.isArray(v) ? v : [v]).map(id).filter(Boolean); props[fd.p] = W.relation(ids); break; }
      case 'multi': props[fd.p] = W.multi((Array.isArray(v) ? v : []).filter((x) => fd.o.includes(x))); break;
      case 'url': props[fd.p] = W.url(httpsUrl(v)); break;
      case 'email': props[fd.p] = W.email(typeof v === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? v.trim() : null); break;
      case 'image': { const u = typeof v === 'string' && /^https:\/\/\S+$/.test(v.trim()) ? v.trim() : null; props[fd.p] = W.files(u); break; }
      default: break;
    }
  }
  return props;
}

function bad(msg) { const e = new Error(msg); e.status = 400; return e; }

export async function POST(req) {
  let body;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Bad request' }, { status: 400 }); }
  try {
    const res = await handle(body || {});
    clearCache();
    return NextResponse.json({ ok: true, id: res && res.id ? res.id : undefined });
  } catch (e) {
    const status = e.status === 400 ? 400 : 502;
    const msg = e.status === 400 ? e.message
      : e.code === 'validation_error' ? 'Notion did not accept that: ' + e.message
      : e.message || 'Could not save to Notion';
    return NextResponse.json({ error: msg }, { status });
  }
}
