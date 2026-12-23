export interface EscoStats {
  dataset_version: string;
  unique_skills: number;
  digital_skills_count: number;
  unique_occupations: number;
  unique_relations: number;
  essential_relations: number;
  optional_relations: number;
  skill_skill_relations: number;
  skill_duplicates_merged: number;
  occupation_duplicates_merged: number;
}

export interface EscoOccupationSummary {
  uri: string;
  preferred_label: string;
  code: string;
  isco_group: string;
  description: string;
  alt_labels: string[];
  essential_count: number;
  optional_count: number;
  match_score: number | null;
}

export interface EscoSkillSummary {
  uri: string;
  preferred_label: string;
  skill_type: string;
  reuse_level: string;
  description: string;
  alt_labels: string[];
  is_digital: boolean;
  broader_categories: string[];
  match_score: number | null;
}

export interface EscoStudentSkillInput {
  name: string;
  source: string;
  proficiency_level?: number | null;
  verification_status?: string | null;
}

export interface EscoNormalizationRecord {
  raw_skill: string;
  normalized_text: string;
  matched: boolean;
  validated: boolean;
  match_method: string;
  confidence: number;
  esco_uri: string | null;
  preferred_label: string | null;
  skill_type: string | null;
  is_digital: boolean;
  source: string;
  candidates: Array<{
    esco_uri: string;
    preferred_label: string;
    skill_type: string;
    is_digital: boolean;
    score: number;
  }>;
}

export interface EscoRequiredSkill {
  uri: string;
  preferred_label: string;
  relation_type: "essential" | "optional";
  skill_type: string;
  reuse_level: string;
  description: string;
  alt_labels: string[];
  is_digital: boolean;
  broader_categories: string[];
  related_skills: Array<{
    skill_uri: string;
    preferred_label: string;
    relation_type: string;
  }>;
  matched_from?: string;
  match_method?: string;
  match_confidence?: number;
  sources?: string[];
}

export interface EscoRoadmapItem {
  step_order: number;
  skill_uri: string;
  skill_name: string;
  relation_type: "essential" | "optional";
  skill_type: string;
  reuse_level: string;
  is_digital: boolean;
  why_important: string;
  learning_phase: string;
  suggested_project: string;
  related_skills: string[];
  learning_resources: Array<{
    title: string;
    url: string;
    provider: string;
    type: string;
  }>;
  resource_note: string | null;
}

export interface EscoGapAnalysisResponse {
  occupation: {
    uri: string;
    preferred_label: string;
    code: string;
    isco_group: string;
    description: string;
    alt_labels: string[];
  };
  metrics: {
    skill_match_percentage: number;
    readiness_tier: string;
    formula_mode: string;
    formula_explanation: string;
    essential_total: number;
    essential_completed: number;
    essential_remaining: number;
    optional_total: number;
    optional_completed: number;
    optional_remaining: number;
    total_missing: number;
    student_skills_submitted: number;
    student_skills_validated: number;
    student_skills_unmatched: number;
  };
  matched_essential: EscoRequiredSkill[];
  missing_essential: EscoRequiredSkill[];
  matched_optional: EscoRequiredSkill[];
  missing_optional: EscoRequiredSkill[];
  normalization_details: EscoNormalizationRecord[];
  unmatched_student_skills: EscoNormalizationRecord[];
  roadmap: EscoRoadmapItem[];
  student_sources_used: Record<string, number>;
}

export interface EscoExtractedSkill {
  name: string;
  raw_term: string;
  source: string;
  esco_uri: string;
  match_method: string;
  confidence: number;
  is_digital: boolean;
  validated: boolean;
}

export interface EscoExtractionResponse {
  source: string;
  extracted_skills: EscoExtractedSkill[];
  unmatched_terms: string[];
  message: string;
  filename?: string;
  rows_parsed?: number;
  characters_read?: number;
  url?: string;
  repo_metadata?: {
    full_name: string;
    description: string;
    languages: string[];
    topics: string[];
    stars: number;
  } | null;
}
