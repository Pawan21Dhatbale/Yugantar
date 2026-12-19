const base = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api/v1";
export async function checkApiHealth(): Promise<boolean> {
  try { const r = await fetch(`${base}/health`, { signal: AbortSignal.timeout(2500) }); return r.ok; }
  catch { return false; }
}
export interface SkillGapInput {
  skill_id: string; skill_name: string; required_level: number;
  current_level: number; importance_weight: number; confidence: number;
}
export async function calculateSkillGaps(target_role: string, skills: SkillGapInput[]) {
  const r = await fetch(`${base}/analysis/skill-gaps`, {
    method:"POST", headers:{"Content-Type":"application/json"},
    body:JSON.stringify({target_role, skills})
  });
  if (!r.ok) throw new Error("Skill gap analysis request failed.");
  return r.json();
}
