export type UserRole = "student" | "faculty" | "hod" | "admin";
export type PortalType = "student" | "faculty";

export interface UserProfile {
  id: string;
  email: string | null;
  full_name: string | null;
  role: UserRole;
  department_id: string | null;
  department_name: string | null;
  roll_number: string | null;
  designation: string | null;
  graduation_year: number | null;
}

export interface ProfileUpsertPayload {
  full_name?: string;
  role?: "student" | "faculty" | "hod";
  department_name?: string;
  roll_number?: string;
  designation?: string;
  graduation_year?: number;
}

export interface SkillRead {
  id: string;
  canonical_name: string;
  category: string;
  aliases: string[];
  ontology_source: string | null;
  description: string | null;
}

export interface SkillCreatePayload {
  canonical_name: string;
  category: string;
  aliases?: string[];
  ontology_source?: string;
  description?: string;
}

export interface JobRoleSummary {
  id: string;
  title: string;
  description: string | null;
  requirement_count: number;
}

export interface StudentSkillRow {
  skill_id: string;
  skill_name: string;
  category: string;
  proficiency_level: number;
  confidence: number;
  required_level: number | null;
  importance_weight: number | null;
  last_assessed_at: string | null;
}

export interface SkillGapItem {
  skill_id: string;
  skill_name: string;
  required_level: number;
  current_level: number;
  gap: number;
  importance_weight: number;
  confidence: number;
  priority_score: number;
  explanation: string;
}

export interface SkillGapResponse {
  target_role: string;
  items: SkillGapItem[];
  total_gap: number;
}

export interface EvidenceItemSummary {
  id: string;
  student_id: string;
  student_name: string | null;
  skill_id: string | null;
  skill_name: string | null;
  source_type: string;
  title: string;
  source_reference: string | null;
  verification_status: "unverified" | "partially_verified" | "verified" | "rejected" | string;
  confidence: number | null;
  created_at: string | null;
}

export interface EvidenceCreatePayload {
  title: string;
  source_type:
    | "resume"
    | "github"
    | "certificate"
    | "coursework"
    | "assessment"
    | "interview"
    | "project"
    | "faculty_review"
    | "other";
  skill_id?: string;
  source_reference?: string;
  description?: string;
}

export interface AssessmentSummary {
  id: string;
  title: string;
  assessment_type: string;
  status: string;
  started_at: string | null;
  completed_at: string | null;
  created_at: string | null;
}

export interface RecommendationSummary {
  id: string;
  skill_id: string | null;
  skill_name: string | null;
  resource_title: string | null;
  resource_url: string | null;
  reason: string;
  priority_score: number | null;
  status: string;
}

export interface StudentDashboardResponse {
  schema_ready: boolean;
  profile: UserProfile;
  data_status: string;
  selected_role: JobRoleSummary | null;
  available_roles: JobRoleSummary[];
  readiness_score: number | null;
  skills_mapped_count: number;
  evidence_total_count: number;
  evidence_verified_count: number;
  target_roles_count: number;
  skill_items: StudentSkillRow[];
  gap_analysis: SkillGapResponse | null;
  recent_evidence: EvidenceItemSummary[];
  recent_assessments: AssessmentSummary[];
  recommendations: RecommendationSummary[];
}

export interface DepartmentSkillGapRow {
  skill_id: string;
  skill_name: string;
  category: string;
  student_count: number;
  avg_proficiency: number;
  avg_confidence: number;
  target_level: number | null;
  avg_gap: number | null;
}

export interface FacultyStudentRow {
  id: string;
  full_name: string | null;
  email: string | null;
  roll_number: string | null;
  department_name: string | null;
  graduation_year: number | null;
  skills_mapped: number;
  avg_proficiency: number | null;
  avg_confidence: number | null;
  evidence_total: number;
  evidence_verified: number;
}

export interface FacultyDashboardResponse {
  schema_ready: boolean;
  profile: UserProfile;
  data_status: string;
  department_name: string | null;
  total_students: number;
  total_skills: number;
  total_job_roles: number;
  pending_evidence_count: number;
  verified_evidence_count: number;
  avg_proficiency: number | null;
  avg_confidence: number | null;
  department_skill_gaps: DepartmentSkillGapRow[];
  students: FacultyStudentRow[];
  evidence_queue: EvidenceItemSummary[];
  job_roles: JobRoleSummary[];
}
