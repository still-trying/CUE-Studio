/** Every numeric limit in one place (prd.md section 7, FLOWS.md section 7). */
export const LIMITS = {
  projectTitleMin: 1,
  projectTitleMax: 100,
  synopsisMin: 20,
  synopsisMax: 1000,
  optionalFieldMax: 200,
  languageMax: 50,

  youtubeTitleMax: 100,
  titlesPerDirection: 3,
  /** Generated description body. Leaves room for up to 6 links under descriptionMax. */
  descriptionBodyMax: 3500,
  /** Final description, links included. */
  descriptionMax: 5000,

  hashtagMax: 100,
  hashtagsPerDirectionMin: 5,
  hashtagsPerDirectionMax: 12,
  /** Final merged hashtags (our rule, well under YouTube's 60). */
  hashtagsFinalMax: 15,

  /** Per-provider time budget in ms; the route's maxDuration is 60 s. */
  aiTimeoutMs: 20_000,
  /** Output token caps per AI call. */
  aiMaxOutputTokensDirections: 2500,
  aiMaxOutputTokensSection: 1200,

  /** AI request limits (ARCHITECTURE.md section 8). */
  aiPerIpPerWindow: 10,
  aiWindowMinutes: 10,
  aiGlobalPerDay: 200,

  /** Largest request body any route will read. */
  bodyMaxBytes: 64_000,
  searchMax: 100,
  savedHashtagsMax: 15,
  listDefaultLimit: 50,
  listMaxLimit: 100,
  sectionRevisionsKeep: 10,

  profileNameMax: 100,
  profileToneMax: 200,
  profileLinksMax: 6,
  linkLabelMax: 40,
  linkUrlMax: 200,
  profileHashtagsMax: 8,
} as const;
