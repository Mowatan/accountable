// Mirrors the backend's responses (backend/accountable/queries.py and the routers).

export type Stage = "new" | "qualified" | "proposal" | "negotiation" | "won" | "lost";
export type Status = "lead" | "qualified" | "customer";
export type ActivityType = "note" | "call" | "email" | "stage_change";
export type FollowUpState = "done" | "overdue" | "upcoming" | "scheduled" | null;

export interface Organization {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  contact_count: number;
  open_deal_count: number;
  open_pipeline_cents: number;
  won_cents: number;
}

export interface OrganizationDetail extends Organization {
  contacts: Contact[];
  deals: Deal[];
}

export interface Contact {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  organization_name: string | null;
  status: Status;
}

export interface ContactDetail extends Contact {
  deals: Deal[];
  timeline: Activity[];
}

export interface Deal {
  id: number;
  name: string;
  organization_id: number | null;
  organization_name: string | null;
  contact_id: number | null;
  contact_name: string | null;
  stage: Stage;
  value_cents: number;
  probability: number;
  expected_cents: number;
  close_date: string | null;
  position: number;
  late: boolean;
}

export interface DealDetail extends Deal {
  timeline: Activity[];
}

export interface Activity {
  id: number;
  type: ActivityType;
  contact_id: number | null;
  contact_name: string | null;
  deal_id: number | null;
  deal_name: string | null;
  organization_id: number | null;
  organization_name: string | null;
  subject_name: string | null;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  done: boolean;
  from_stage: Stage | null;
  to_stage: Stage | null;
  follow_up_state: FollowUpState;
  orphaned: boolean;
}

export interface OrganizationImpact {
  name: string;
  contacts: number;
  deals: number;
}

export interface ContactImpact {
  name: string;
  activities: number;
  deals: number;
}

export interface DealImpact {
  name: string;
  activities: number;
}

export interface Dashboard {
  now: string;
  greeting: { salutation: string; phrase: string; rest: string };
  headline: {
    won_this_month_cents: number;
    won_this_month_count: number;
    open_pipeline_cents: number;
    open_count: number;
    expected_cents: number;
    won_12m_cents: number;
    won_12m_count: number;
    lost_12m_count: number;
    win_rate: number | null;
    late_count: number;
  };
  months: { month: string; won_cents: number; won_count: number; lost_count: number; partial: boolean }[];
  pipeline: { stage: Stage; count: number; probability: number; value_cents: number; expected_cents: number }[];
  funnel: { stage: Stage; value_cents: number; deals: number; kept_pct: number | null }[];
  follow_ups: Activity[];
  overdue_count: number;
  recent_activity: Activity[];
}
