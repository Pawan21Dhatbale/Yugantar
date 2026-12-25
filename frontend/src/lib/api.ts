const BASE = import.meta.env.VITE_API_BASE_URL ?? "/api/v1";

let activeUserId = "";

export function setActiveUserId(userId: string) {
  activeUserId = userId;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers ?? {});
  if (activeUserId) {
    headers.set("X-User-Id", activeUserId);
  }
  const res = await fetch(`${BASE}${path}`, { ...init, headers });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.detail) message = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
    } catch {
      // ignore json parse error
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export interface LocalUser {
  id: string;
  name: string;
  email: string;
  role: "student" | "faculty";
  department?: string | null;
  roll_number?: string | null;
}

export interface RegisterPayload {
  full_name: string;
  email: string;
  role: "student" | "faculty";
  department?: string;
  roll_number?: string;
}

export interface HealthResponse {
  status: string;
  service: string;
  mode: string;
  integrations: {
    supabase: boolean;
    gemini: boolean;
    github_token: boolean;
    judge0: boolean;
  };
}

export interface RoleSummary {
  id: string;
  title: string;
  normalized_title: string;
  description?: string | null;
  source_name?: string | null;
  source_url?: string | null;
}

export interface RoleRequirement {
  id: string;
  job_role_id: string;
  skill_id: string;
  skill_name?: string | null;
  skill_category?: string | null;
  required_level: number;
  importance_weight: number;
  requirement_type: string;
  source_excerpt?: string | null;
}

export interface SkillGapItem {
  skill_id: string;
  skill_name: string;
  required_level: number;
  current_level: number;
  effective_level: number;
  raw_gap: number;
  learning_gap: number;
  importance_weight: number;
  confidence: number;
  unlock_weight: number;
  unlock_count: number;
  learning_priority: number;
  verification_priority: number;
  action_bucket: "met" | "verify" | "learn" | "learn_and_verify";
  verification_status: string;
  discrepancy_flag?: boolean;
  discrepancy_note?: string | null;
  explanation: string;
}

export interface RoleAnalysisResponse {
  target_role: string;
  role_id: string;
  items: SkillGapItem[];
  total_learning_gap: number;
  claimed_readiness: number;
  verified_readiness: number;
  unverified_count: number;
  met_count: number;
  has_entries?: boolean;
  next_best_action: {
    type: "verify" | "learn";
    skill_id: string;
    skill_name: string;
    title: string;
    reason: string;
    cta_label: string;
  } | null;
}

export interface ReadinessSnapshot {
  id: string;
  job_role_id: string;
  claimed_readiness: number;
  verified_readiness: number;
  learning_gap_total: number;
  trigger_event: string;
  created_at: string;
}

export interface EvidenceResponse {
  student_id: string;
  profiles: Array<{
    skill_id: string;
    skill_name: string;
    category: string;
    proficiency_level: number;
    claimed_level: number;
    confidence: number;
    effective_level: number;
    verification_status: string;
    source_types: string[];
    evidence_count: number;
    discrepancy_flag: boolean;
    discrepancy_note: string | null;
  }>;
  evidence_items: Array<{
    id: string;
    skill_id: string | null;
    skill_name: string;
    source_type: string;
    source_reference: string | null;
    title: string;
    description: string | null;
    verification_status: string;
    claimed_level: number | null;
    confidence: number;
    created_at: string;
  }>;
  evidence_count: number;
  verified_count: number;
  partially_verified_count: number;
  unverified_count: number;
}

export interface RoadmapResponse {
  role_id: string;
  target_role: string;
  claimed_readiness: number;
  verified_readiness: number;
  nodes: Array<{
    id: string;
    label: string;
    category: string;
    status: "met" | "verify" | "gap" | "locked_by_prereq";
    is_role_requirement: boolean;
    required_level: number | null;
    current_level: number;
    effective_level: number;
    confidence: number;
    learning_gap: number;
    learning_priority: number;
    verification_priority: number;
    prerequisites: string[];
    unlock_count: number;
    position: { x: number; y: number };
  }>;
  edges: Array<{
    id: string;
    source: string;
    target: string;
    relationship_type: string;
    weight: number;
    animated: boolean;
  }>;
  ordered_steps: Array<{
    step: number;
    skill_id: string;
    skill_name: string;
    status: string;
    is_role_requirement: boolean;
    action: string;
    learning_priority: number;
  }>;
  recommended_resources: Array<{
    id: string;
    title: string;
    resource_type: string;
    provider: string;
    url: string;
    difficulty: string;
    estimated_hours: number;
    description: string;
    coverage_count: number;
    impact_score: number;
    skills_covered: Array<{ skill_id: string; skill_name: string; target_level_gain: number }>;
  }>;
}

export interface MCQStartResponse {
  assessment_id: string;
  skill_id: string;
  skill_name: string;
  mode: string;
  question_count: number;
  questions: Array<{ id: string; prompt: string; options: string[]; difficulty: number }>;
}

export interface MCQCompleteResponse {
  assessment_id: string;
  skill_id: string;
  skill_name: string;
  correct: number;
  total: number;
  score_pct: number;
  proficiency_observed: number;
  confidence_observed: number;
  new_snapshot: ReadinessSnapshot;
  breakdown: Array<{
    id: string;
    prompt: string;
    chosen_index: number | null;
    correct_index: number;
    is_correct: boolean;
    explanation: string;
  }>;
}

export interface CodingStartResponse {
  skill_id: string;
  judge0_configured: boolean;
  title: string;
  prompt: string;
  sample_input: string;
  expected_output: string;
  starter_code: string;
  message: string;
}

export interface CodingRunResponse {
  configured: boolean;
  result: {
    status?: { id?: number; description?: string } | null;
    stdout?: string | null;
    stderr?: string | null;
    compile_output?: string | null;
    message?: string | null;
    time?: string | null;
    memory?: number | null;
  };
}

export interface CourseItem {
  id: string;
  code: string;
  title: string;
  semester: number;
  outcomes: Record<string, number>;
  department_id: string;
  is_reference: boolean;
}

export interface HeatmapResponse {
  department_id: string;
  role_id: string;
  role_title: string;
  cohort_size: number;
  is_synthetic_demo_data: boolean;
  students: string[];
  skills: string[];
  heatmap_data: number[][];
  skill_summaries: Array<{
    skill_id: string;
    skill_name: string;
    required_level: number;
    avg_proficiency: number;
    avg_confidence: number;
    avg_effective_level: number;
    cohort_gap: number;
    pct_meeting_claimed: number;
    pct_meeting_verified: number;
  }>;
}

export interface CurriculumDriftResponse {
  department_id: string;
  role_id: string;
  role_title: string;
  is_synthetic_demo_data: boolean;
  courses_analyzed: number;
  courses: CourseItem[];
  summary: {
    missing_from_syllabus: number;
    major_drift: number;
    aligned: number;
    alignment_pct: number;
  };
  items: Array<{
    skill_id: string;
    skill_name: string;
    required_level: number;
    importance_weight: number;
    syllabus_coverage: number;
    curriculum_gap: number;
    severity: string;
    covering_courses: string[];
    suggested_action: string;
  }>;
}

export const api = {
  health: () => request<HealthResponse>("/health"),
  loginHints: () =>
    request<{
      student_example: string;
      faculty_example: string;
      student_domains: string[];
      faculty_domains: string[];
      supabase_connected: boolean;
    }>("/local-app/login-hints"),
  login: (email: string) =>
    request<{ user: LocalUser; role_detected: "student" | "faculty"; storage: string }>("/local-app/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    }),
  register: (payload: RegisterPayload) =>
    request<{ user: LocalUser; role_detected: "student" | "faculty"; storage: string; message: string }>(
      "/local-app/register",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
    ),
  listSkills: () => request<{ items: Array<{ id: string; canonical_name: string; category: string }>; count: number }>("/skills/"),
  addCustomSkill: (name: string, category = "technical") =>
    request<{ skill: { id: string; canonical_name: string; category: string }; message: string }>("/local-app/skills", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, category }),
    }),
  listCourses: (departmentId = "dept-main") =>
    request<{ items: CourseItem[]; count: number }>(`/local-app/courses?department_id=${encodeURIComponent(departmentId)}`),
  addCourse: (
    code: string,
    title: string,
    semester: number,
    outcomes: Record<string, number>,
    departmentId = "dept-main",
  ) =>
    request<{ course: CourseItem; message: string }>("/local-app/courses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, title, semester, outcomes, department_id: departmentId }),
    }),
  deleteCourse: (courseId: string, departmentId = "dept-main") =>
    request<{ deleted: boolean }>(
      `/local-app/courses/${encodeURIComponent(courseId)}?department_id=${encodeURIComponent(departmentId)}`,
      { method: "DELETE" },
    ),
  listRoles: () => request<{ items: RoleSummary[]; count: number }>("/roles/"),
  roleRequirements: (roleId: string) =>
    request<{ role: RoleSummary; requirements: RoleRequirement[]; count: number }>(`/roles/${roleId}/requirements`),
  analyzeRole: (roleId: string) => request<RoleAnalysisResponse>(`/analysis/me/${roleId}`),
  history: (roleId: string) => request<{ role_id: string; snapshots: ReadinessSnapshot[] }>(`/analysis/history/${roleId}`),
  roadmap: (roleId: string) => request<RoadmapResponse>(`/roadmap/${roleId}`),
  evidence: () => request<EvidenceResponse>("/evidence/me"),
  addManualSkill: (skill_id: string, level: number, note: string, role_id: string) =>
    request<{ message: string }>("/evidence/manual", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ skill_id, level, note, role_id }),
    }),
  deleteEvidence: (evidenceId: string, roleId: string) =>
    request<{ deleted: boolean; message: string }>(`/evidence/${encodeURIComponent(evidenceId)}?role_id=${encodeURIComponent(roleId)}`, {
      method: "DELETE",
    }),
  clearMyData: () => request<{ status: string; message: string }>("/evidence/clear", { method: "POST" }),
  syncGitHub: (username: string, role_id: string) =>
    request<{ mode: string; username: string; repos_analyzed: number; skills_updated: string[]; message: string }>("/evidence/github/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, role_id, allow_demo_fallback: false }),
    }),
  ingestResumeText: (text: string, role_id: string, filename = "pasted_resume.txt") =>
    request<{ mode: string; skills_extracted: number; claimed_readiness: number; verified_readiness: number; message: string }>(
      "/demo-ingestion/resume-text",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, role_id, filename }),
      },
    ),
  ingestResumePdf: async (file: File, roleId: string) => {
    const form = new FormData();
    form.append("file", file);
    return request<{ mode: string; skills_extracted: number; claimed_readiness: number; verified_readiness: number; message: string }>(
      `/demo-ingestion/resume?role_id=${encodeURIComponent(roleId)}`,
      { method: "POST", body: form },
    );
  },
  ingestJD: (title: string, text: string) =>
    request<{
      mode: string;
      role: RoleSummary;
      requirements_count: number;
      claimed_readiness: number;
      verified_readiness: number;
      skills: Array<{
        skill_id: string;
        canonical_name: string;
        raw_phrase: string;
        source_excerpt: string;
        level_hint: number;
        importance_weight: number;
        requirement_type: string;
      }>;
      message: string;
    }>(
      "/demo-ingestion/job-description",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, text }),
      },
    ),
  startMCQ: (skill_id: string) =>
    request<MCQStartResponse>("/assessments/mcq/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ skill_id }),
    }),
  completeMCQ: (assessmentId: string, answers: Record<string, number>, role_id: string) =>
    request<MCQCompleteResponse>(`/assessments/${assessmentId}/complete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers, role_id }),
    }),
  startCoding: (skill_id: string) =>
    request<CodingStartResponse>(
      "/assessments/coding/start",
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ skill_id }) },
    ),
  submitCoding: (source_code: string, stdin: string, expected_output: string) =>
    request<CodingRunResponse>("/assessments/coding/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source_code, language: "python", stdin, expected_output }),
    }),
  startInterview: (skill_id: string) =>
    request<{ interview_id: string; skill_name: string; mode: string; total_questions: number; question: string }>(
      "/interviews/start",
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ skill_id }) },
    ),
  replyInterview: (interviewId: string, answer: string) =>
    request<{
      turn_number: number;
      total_questions: number;
      has_next_question: boolean;
      next_question: string | null;
      evaluation: { correctness: number; depth: number; clarity: number; applied_reasoning: number; feedback: string };
    }>(`/interviews/${interviewId}/reply`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answer }),
    }),
  finishInterview: (interviewId: string, role_id: string) =>
    request<{ proficiency_observed: number; confidence_observed: number; turns_completed: number; new_snapshot: ReadinessSnapshot }>(
      `/interviews/${interviewId}/finish`,
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role_id }) },
    ),
  heatmap: (roleId: string, departmentId = "dept-main") =>
    request<HeatmapResponse>(`/analytics/department/${encodeURIComponent(departmentId)}/heatmap?role_id=${encodeURIComponent(roleId)}`),
  curriculumDrift: (roleId: string, departmentId = "dept-main") =>
    request<CurriculumDriftResponse>(
      `/analytics/department/${encodeURIComponent(departmentId)}/curriculum-drift?role_id=${encodeURIComponent(roleId)}`,
    ),
};

export async function checkApiHealth(): Promise<boolean> {
  try {
    await api.health();
    return true;
  } catch {
    return false;
  }
}
