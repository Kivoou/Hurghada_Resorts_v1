import { ChecklistDetail, ContextDetail, DashboardDetail, ReviewsDetail, SpecDetail } from './details.jsx';
import { K2Card } from './k2.jsx';
import { TabsDetail } from './tabsDetail.jsx';
import { ClassicCard, FactsCard, LedgerCard, PlaceCard, ScoreboardCard, VerdictCard } from './cards.jsx';

/** Row layout bodies by key (src/domain/layouts.js). */
export const CARD_BODIES = {
  k2: K2Card, classic: ClassicCard, scoreboard: ScoreboardCard, ledger: LedgerCard, verdict: VerdictCard, facts: FactsCard, place: PlaceCard,
};

/** Detail layout bodies by key; 'classic' is rendered by ResortDetail itself. */
export const DETAIL_BODIES = {
  tabs: TabsDetail, dashboard: DashboardDetail, spec: SpecDetail, reviews: ReviewsDetail, context: ContextDetail, checklist: ChecklistDetail,
};
