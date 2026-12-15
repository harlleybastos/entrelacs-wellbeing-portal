export type UserRole = 'employee' | 'hr_admin';

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  organization_name: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface Question {
  id: 'connection' | 'support' | 'workload';
  prompt: string;
}

export interface ScaleOption {
  value: number;
  label: string;
}

export interface Questionnaire {
  version: string;
  scale: ScaleOption[];
  questions: Question[];
  notice: string;
}

export interface AssessmentAnswer {
  question_key: string;
  score: number;
}

export interface DraftAssessment {
  id: string;
  status: 'draft';
  created_at: string;
  updated_at: string;
  answers: AssessmentAnswer[];
}

export interface AssessmentResult {
  id: string;
  created_at: string;
  completed_at: string;
  overall_score: number;
  answers: AssessmentAnswer[];
}

export interface TeamOption {
  id: string;
  name: string;
}

export interface HRDashboard {
  organization_name: string;
  reporting_month: string;
  selected_team_id: string | null;
  selected_team_name: string | null;
  teams: TeamOption[];
  minimum_cohort_size: number;
  eligible_employees: number;
  respondents: number;
  participation_rate: number | null;
  average_score: number | null;
  suppressed: boolean;
  message: string | null;
}
