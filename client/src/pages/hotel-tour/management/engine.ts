export const keys = ['marketing', 'food', 'staff', 'care', 'crm', 'reserve'] as const;
export type BudgetKey = typeof keys[number];
export type Budget = Record<BudgetKey, number>;
export type Strategy = {
  budget: Budget;
  price: 'benefits' | 'weekday' | 'discount';
  food: 'none' | 'tea' | 'pool' | 'combo';
  rollout: 'pilot' | 'full';
};
export const defaultStrategy: Strategy = {
  budget: { marketing: 100, food: 65, staff: 40, care: 35, crm: 20, reserve: 20 },
  price: 'benefits', food: 'combo', rollout: 'full',
};
export const markets = {
  normal: { seed: 27, demand: 0, conversion: 1 },
  soft: { seed: 74, demand: -5, conversion: .65 },
  peak: { seed: 103, demand: 6, conversion: 1.12 },
} as const;
export type Market = keyof typeof markets;
export const previous = { room: 4_200_000_000, food: 850_000_000, roof: 350_000_000, other: 200_000_000, expense: 3_500_000_000, satisfaction: 4.7 };
export const baseline = { room: 3_600_000_000, food: 700_000_000, roof: 250_000_000, other: 150_000_000,
  revenue: 4_700_000_000, expense: 3_400_000_000, profit: 1_300_000_000, nights: 1800, available: 3000, adr: 2_000_000, revpar: 1_200_000, satisfaction: 4.3 };
export const target = { revenue: 5_405_000_000, margin: 1_600_000_000, occupancy: 70, satisfaction: 4.5, budget: 300 };
export const million = 1_000_000;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const ratio = (numerator: number, denominator: number) => denominator ? numerator / denominator : 0;
export const budgetTotal = (budget: Budget) => keys.reduce((sum, key) => sum + budget[key], 0);
export const validStrategy = (plan: Strategy) =>
  keys.every((key) => Number.isSafeInteger(plan.budget[key]) && plan.budget[key] >= 0 && plan.budget[key] <= target.budget) &&
  budgetTotal(plan.budget) <= target.budget && [0, 10, 40, 60].includes(plan.budget.staff) &&
  ['benefits','weekday','discount'].includes(plan.price) && ['none','tea','pool','combo'].includes(plan.food) &&
  ['pilot','full'].includes(plan.rollout);

export function breakEven(discount = .15, occupancy = .7) {
  const discountedAdr = Math.round(baseline.adr * (1 - discount));
  const exactNights = ratio(baseline.room, discountedAdr);
  const roomRevenue = Math.round(baseline.available * occupancy) * discountedAdr;
  return { discountedAdr, exactNights, sellableNights: baseline.available, minimumNights: Math.ceil(exactNights),
    occupancy: exactNights / baseline.available * 100, roomRevenue, gap: baseline.room - roomRevenue };
}

export type Incident = { id: number; day: number; resolved?: 'coordinate' | 'limit' };
export type Day = { day: number; nights: number; room: number; food: number; roof: number; other: number; expense: number;
  campaignCost: number; workload: number; employee: number; satisfaction: number; demand: number; queue: number;
  roofGuests: number; inventory: number; capacity: number; converted: number; availableStaff: number };
export type Campaign = {
  market: Market; day: number; status: 'arrival' | 'invited' | 'meeting' | 'running' | 'midterm' | 'finished';
  plan?: Strategy; days: Day[]; incidents: Incident[]; invite?: { title: string; minute: number; duration: number };
  reports: string[]; positions: Record<string, 'reject' | 'revise'>;
  notes: { day: number; budget: number; decision: Strategy; expectedRevenue: number }[]; inspected: string[];
  scheduled: number; approved: boolean; clock: number; incidentCosts: number;
};
export const newCampaign = (market: Market = 'normal'): Campaign => ({
  market, day: 0, status: 'arrival', days: [], incidents: [], reports: [], positions: {}, notes: [], inspected: [],
  scheduled: 0, approved: false, clock: 8 * 60, incidentCosts: 0,
});
const copyPlan = (plan: Strategy) => ({ ...plan, budget: { ...plan.budget } });
export function scheduleMeeting(state: Campaign, title: string, minute: number, duration = 45): Campaign {
  if (!['arrival','invited'].includes(state.status) || !title.trim() || !Number.isInteger(minute) ||
      !Number.isInteger(duration) || duration < 15 || duration > 90 || minute < 8 * 60 + 30 || minute + duration > 11 * 60 + 30) return state;
  return { ...state, status: 'invited', scheduled: state.scheduled + 1, invite: { title: title.trim().slice(0, 90), minute, duration } };
}
export function cancelMeeting(state: Campaign): Campaign {
  return state.status === 'invited' ? { ...state, status: 'arrival', invite: undefined } : state;
}
export function openMeeting(state: Campaign): Campaign {
  if (state.status !== 'invited' || !state.invite) return state;
  return { ...state, status: 'meeting', clock: state.invite.minute };
}
export function discuss(state: Campaign, agent: string): Campaign {
  return state.status === 'meeting' && !state.reports.includes(agent) ? { ...state, reports: [...state.reports, agent] } : state;
}
export function positionOnProposal(state: Campaign, agent: string, position: Campaign['positions'][string]): Campaign {
  return state.status === 'meeting' && state.reports.includes(agent) ? { ...state, positions:{...state.positions,[agent]:position} } : state;
}
export const reviewReady = (state: Campaign) => ['SIM-H8', 'SIM-H6', 'SIM-H3', 'SIM-H10'].every((id) => state.reports.includes(id));
export function approve(state: Campaign, plan: Strategy): Campaign {
  if (!validStrategy(plan) || !['meeting','midterm'].includes(state.status) ||
      (state.status === 'meeting' && !reviewReady(state))) return state;
  const spent = state.days.reduce((sum, day) => sum + day.campaignCost, 0) + state.incidentCosts;
  const remainingTicks = state.status === 'midterm' ? 30 - state.day : 30;
  const committed = Math.ceil((budgetTotal(plan.budget) - plan.budget.reserve) * million * remainingTicks / 30);
  if (spent + committed + plan.budget.reserve * million > target.budget * million) return state;
  const approved = copyPlan(plan);
  const expectedRevenue = summarize(state).revenue + expectedRemainder(state,approved);
  return { ...state, status: 'running', plan: approved, approved: true,
    notes: [...state.notes, { day: state.day, budget: budgetTotal(plan.budget), decision: approved, expectedRevenue }] };
}
export function inspect(state: Campaign, zone: string): Campaign {
  return state.inspected.includes(zone) ? state : { ...state, inspected: [...state.inspected, zone] };
}
export function resolveIncident(state: Campaign, id: number, response: NonNullable<Incident['resolved']>): Campaign {
  const incident = state.incidents.find((row) => row.id === id && !row.resolved);
  if (!incident || state.status === 'finished') return state;
  const cost = response === 'coordinate' ? 2 * million : 0;
  const remainingCommitment = state.plan ? (budgetTotal(state.plan.budget) - state.plan.budget.reserve) * million * (30 - state.day) / 30 : 0;
  if (summarize(state).campaignCost + remainingCommitment + cost > target.budget * million) return state;
  return { ...state, incidentCosts: state.incidentCosts + cost,
    incidents: state.incidents.map((row) => row === incident ? { ...row, resolved: response } : row) };
}
function random(seed: number, day: number) {
  const value = Math.imul(seed + day * 1337, 0x45d9f3b) >>> 0;
  return ((value ^ (value >>> 16)) >>> 0) / 0x100000000;
}

export function projectDay(state: Campaign, plan: Strategy, day: number): Day {
  const { budget } = plan, market = markets[state.market];
  const variance = (random(market.seed, day) - .5) * 12;
  const adr = { benefits: 2_000_000, weekday: 1_880_000, discount: 1_700_000 }[plan.price];
  const converted = Math.round(budget.marketing * .063 * market.conversion);
  const demand = 60 + market.demand + variance + (baseline.adr - adr) / 43_000 + converted + budget.crm * .13 + budget.care * .025;
  const nights = clamp(Math.round(demand), 0, 100);
  const activeFood = plan.rollout === 'full' || day <= 7;
  const diningBoost = activeFood && ['tea','combo'].includes(plan.food) ? Math.min(34, budget.food * .42) : 0;
  const poolBoost = activeFood && ['pool','combo'].includes(plan.food) ? Math.min(28, budget.food * .37) : 0;
  const capacity = 38 + budget.staff * .44;
  const open = state.incidents.filter((row) => !row.resolved).length;
  const limits = state.incidents.filter((row) => row.resolved === 'limit').length;
  const roofGuests = Math.round(Math.max(0, 19 + poolBoost + nights * .15 - limits * 3));
  const availableStaff = 48 + Math.round(budget.staff / 10) - (state.incidents.some(row => row.id === 3 && !row.resolved) ? 2 : 0);
  const workload = clamp(Math.round((nights * .6 + roofGuests * .41 + open * 2) / Math.max(1, availableStaff) * 66), 28, 135);
  const queue = Math.max(1, Math.round((nights - 57) * .42 + Math.max(0, roofGuests - capacity) * .7 + open * 2.8 - budget.staff * .11 + 4));
  const inventory = clamp(Math.round(89 - (diningBoost + poolBoost) * .8 + budget.food * .12 - open * 3), 0, 100);
  const satisfaction = clamp(4.34 + budget.care * .006 + budget.staff * .004 + budget.crm * .004 - queue * .017 - open * .035, 1, 5);
  const food = Math.round(baseline.food / 30 + (nights - 60) * 180_000 + diningBoost * 399_000);
  const roof = Math.round(baseline.roof / 30 + (nights - 60) * 55_000 + Math.max(0, Math.min(roofGuests, capacity) - 28) * 350_000);
  const campaignCost = Math.floor((budgetTotal(budget) - budget.reserve) * million * day / 30) -
    Math.floor((budgetTotal(budget) - budget.reserve) * million * (day - 1) / 30);
  const expense = Math.round(baseline.expense / 30 + Math.max(0, nights - 60) * 162_000 + diningBoost * 92_000 + poolBoost * 34_000) + campaignCost;
  return { day, nights, room: nights * adr, food: Math.max(0, food), roof: Math.max(0, roof), other: 5_000_000 + budget.care * 38_000,
    expense, campaignCost, workload, employee: clamp(90 - (workload - 65) * .7, 15, 100),
    satisfaction, demand, queue, roofGuests, inventory, capacity, converted, availableStaff };
}
export function expectedRemainder(state: Campaign, plan: Strategy) {
  let revenue = 0;
  for (let day=state.day+1;day<=30;day++) {
    const projection = projectDay(state,plan,day);
    revenue += projection.room + projection.food + projection.roof + projection.other;
  }
  return revenue;
}

export function nextDay(state: Campaign): Campaign {
  if (state.status !== 'running' || !state.plan) return state;
  const day = state.day + 1;
  const result = projectDay(state, state.plan, day);
  const tests = [result.roofGuests > result.capacity, result.roofGuests > 49 && result.queue > 7,
    day >= 8 && result.workload > 84, result.inventory < 59 && result.roofGuests > 40, day >= 10 && result.converted <= 4,
    day >= 5, day >= 11, day >= 14 && result.queue > 9, result.queue > 12, state.market === 'peak' && day >= 17];
  const newIncident = tests.findIndex((condition, i) => condition && !state.incidents.some((row) => row.id === i + 1)) + 1;
  const incidents = newIncident && day % 3 === 2 ? [...state.incidents, { id: newIncident, day }] : state.incidents;
  return { ...state, day, days: [...state.days, result], incidents, clock: 8 * 60 + day % 7 * 135,
    status: day === 15 ? 'midterm' : day === 30 ? 'finished' : 'running' };
}
export function advance(state: Campaign, period: number) {
  for (let step = 0; step < period && state.status === 'running'; step++) state = nextDay(state);
  return state;
}
export function summarize(state: Campaign) {
  const total = (key: keyof Day) => state.days.reduce((sum, item) => sum + item[key], 0);
  const available = state.days.length * 100;
  const room = total('room'), revenue = room + total('food') + total('roof') + total('other');
  const expense = total('expense') + state.incidentCosts;
  const nights = total('nights'), fraction = state.days.length / 30;
  return { room, revenue, expense, profit: revenue - expense, nights, available, occupancy: ratio(nights, available) * 100,
    adr: ratio(room, nights), revpar: ratio(room, available), growth: ratio(revenue - baseline.revenue * fraction, baseline.revenue * fraction) * 100,
    satisfaction: ratio(total('satisfaction'), state.days.length), workload: ratio(total('workload'), state.days.length),
    employee: ratio(total('employee'), state.days.length), campaignCost: total('campaignCost') + state.incidentCosts };
}
export function score(state: Campaign) {
  const m = summarize(state), resolved = state.incidents.filter(row => row.resolved).length;
  const points = (value: number, maximum: number) => clamp(Math.round(value * maximum), 0, maximum);
  const breakdown = [points(m.growth / 15, 20), points(m.profit / target.margin, 20),
    points(m.employee / 90, 15), points((m.satisfaction - 3) / 1.5, 15),
    points(m.campaignCost <= target.budget * million ? 1 : 0, 10),
    points((state.reports.length + state.inspected.length) / 7, 10),
    points(state.incidents.length ? resolved / state.incidents.length : 1, 10)];
  const outcome = m.satisfaction < 3.85 ? 4 : m.workload > 91 ? 3 : m.growth < 4 ? 5 :
    m.profit < target.margin ? 2 : m.revenue >= target.revenue && m.occupancy >= 70 && m.satisfaction >= 4.5 ? 0 : 1;
  return { breakdown, total: breakdown.reduce((a,b) => a + b, 0), outcome };
}
