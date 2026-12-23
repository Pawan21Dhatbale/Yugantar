import type {
  EscoExtractionResponse,
  EscoGapAnalysisResponse,
  EscoOccupationSummary,
  EscoSkillSummary,
  EscoStats,
  EscoStudentSkillInput,
} from "../types/esco";
import type {
  EvidenceCreatePayload,
  EvidenceItemSummary,
  FacultyDashboardResponse,
  ProfileUpsertPayload,
  SkillCreatePayload,
  SkillRead,
  StudentDashboardResponse,
  UserProfile,
} from "../types/app";

const base = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api/v1";

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const response = await fetch(`${base}${path}`, { ...options, headers });
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = await response.json();
      if (body?.detail) message = String(body.detail);
    } catch {
      // Ignore JSON parse failure and keep default status message.
    }
    throw new Error(message);
  }
  return response.json() as Promise<T>;
}

export async function checkApiHealth(): Promise<boolean> {
  try {
    const r = await fetch(`${base}/health`, { signal: AbortSignal.timeout(2500) });
    return r.ok;
  } catch {
    return false;
  }
}

export interface SkillGapInput {
  skill_id: string;
  skill_name: string;
  required_level: number;
  current_level: number;
  importance_weight: number;
  confidence: number;
}

export async function calculateSkillGaps(target_role: string, skills: SkillGapInput[]) {
  return apiRequest("/analysis/skill-gaps", {
    method: "POST",
    body: JSON.stringify({ target_role, skills }),
  });
}

export async function fetchMe(token: string): Promise<UserProfile> {
  return apiRequest<UserProfile>("/auth/me", { method: "GET" }, token);
}

export async function upsertProfile(
  token: string,
  payload: ProfileUpsertPayload
): Promise<UserProfile> {
  return apiRequest<UserProfile>(
    "/auth/profile",
    { method: "POST", body: JSON.stringify(payload) },
    token
  );
}

export async function fetchStudentDashboard(
  token: string,
  targetRoleId?: string
): Promise<StudentDashboardResponse> {
  const qs = targetRoleId ? `?target_role_id=${encodeURIComponent(targetRoleId)}` : "";
  return apiRequest<StudentDashboardResponse>(`/dashboard/student${qs}`, { method: "GET" }, token);
}

export async function submitStudentEvidence(
  token: string,
  payload: EvidenceCreatePayload
): Promise<EvidenceItemSummary> {
  return apiRequest<EvidenceItemSummary>(
    "/dashboard/student/evidence",
    { method: "POST", body: JSON.stringify(payload) },
    token
  );
}

export async function fetchFacultyDashboard(token: string): Promise<FacultyDashboardResponse> {
  return apiRequest<FacultyDashboardResponse>("/dashboard/faculty", { method: "GET" }, token);
}

export async function verifyEvidence(
  token: string,
  evidenceId: string,
  verification_status: "unverified" | "partially_verified" | "verified" | "rejected",
  confidence?: number
): Promise<EvidenceItemSummary> {
  return apiRequest<EvidenceItemSummary>(
    `/dashboard/faculty/evidence/${encodeURIComponent(evidenceId)}`,
    {
      method: "PATCH",
      body: JSON.stringify({
        verification_status,
        ...(confidence !== undefined ? { confidence } : {}),
      }),
    },
    token
  );
}

export async function fetchSkills(): Promise<SkillRead[]> {
  return apiRequest<SkillRead[]>("/skills/", { method: "GET" });
}

export async function createSkill(token: string, payload: SkillCreatePayload): Promise<SkillRead> {
  return apiRequest<SkillRead>(
    "/skills/",
    { method: "POST", body: JSON.stringify(payload) },
    token
  );
}

export async function fetchEscoStats(): Promise<EscoStats> {
  return apiRequest<EscoStats>("/esco/stats", { method: "GET" });
}

export async function searchEscoOccupations(
  query: string,
  limit = 15
): Promise<EscoOccupationSummary[]> {
  return apiRequest<EscoOccupationSummary[]>(
    `/esco/occupations?q=${encodeURIComponent(query)}&limit=${limit}`,
    { method: "GET" }
  );
}

export async function searchEscoSkills(
  query: string,
  limit = 12,
  digitalOnly = false
): Promise<EscoSkillSummary[]> {
  return apiRequest<EscoSkillSummary[]>(
    `/esco/skills?q=${encodeURIComponent(query)}&limit=${limit}&digital_only=${digitalOnly}`,
    { method: "GET" }
  );
}

export async function fetchEscoStudentSources(
  token: string
): Promise<{ schema_ready: boolean; skills: EscoStudentSkillInput[]; sources_count: Record<string, number> }> {
  return apiRequest(
    "/esco/student-sources",
    { method: "GET" },
    token
  );
}

export async function runEscoGapAnalysis(
  occupationUri: string,
  manualSkills: EscoStudentSkillInput[],
  includeStudentProfile: boolean,
  token?: string | null
): Promise<EscoGapAnalysisResponse> {
  return apiRequest<EscoGapAnalysisResponse>(
    "/esco/gap-analysis",
    {
      method: "POST",
      body: JSON.stringify({
        occupation_uri: occupationUri,
        manual_skills: manualSkills,
        include_student_profile: includeStudentProfile,
      }),
    },
    token
  );
}

export async function saveEscoRoleToSupabase(
  token: string,
  occupationUri: string,
  includeOptional = true
): Promise<{
  job_role_id: string;
  title: string;
  esco_uri: string;
  skills_synced: number;
  requirements_synced: number;
}> {
  return apiRequest(
    "/esco/save-target-role",
    {
      method: "POST",
      body: JSON.stringify({
        occupation_uri: occupationUri,
        include_optional: includeOptional,
      }),
    },
    token
  );
}

async function uploadExtractFile(path: string, file: File): Promise<EscoExtractionResponse> {
  const formData = new FormData();
  formData.append("file", file);
  const response = await fetch(`${base}${path}`, { method: "POST", body: formData });
  if (!response.ok) {
    let message = `Upload failed (${response.status})`;
    try {
      const body = await response.json();
      if (body?.detail) message = String(body.detail);
    } catch {
      // Keep default status message
    }
    throw new Error(message);
  }
  return response.json() as Promise<EscoExtractionResponse>;
}

export async function extractSkillsFromText(
  text: string,
  source = "text"
): Promise<EscoExtractionResponse> {
  return apiRequest<EscoExtractionResponse>("/esco/extract/text", {
    method: "POST",
    body: JSON.stringify({ text, source }),
  });
}

export async function extractSkillsFromCsv(file: File): Promise<EscoExtractionResponse> {
  return uploadExtractFile("/esco/extract/csv", file);
}

export async function extractSkillsFromPdf(file: File): Promise<EscoExtractionResponse> {
  return uploadExtractFile("/esco/extract/pdf", file);
}

export async function extractSkillsFromProjectLink(url: string): Promise<EscoExtractionResponse> {
  return apiRequest<EscoExtractionResponse>("/esco/extract/project-link", {
    method: "POST",
    body: JSON.stringify({ url }),
  });
}
