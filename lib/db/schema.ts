import { sqliteTable, text, integer, uniqueIndex } from "drizzle-orm/sqlite-core";

export const tenders = sqliteTable(
  "tenders",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    source: text("source", { enum: ["bzp", "ted"] }).notNull(),
    sourceId: text("source_id").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    cpvCodes: text("cpv_codes", { mode: "json" }).$type<string[]>().notNull(),
    province: text("province"),
    city: text("city"),
    buyerName: text("buyer_name"),
    estimatedValue: integer("estimated_value"),
    publicationDate: integer("publication_date", { mode: "timestamp" }),
    submissionDeadline: integer("submission_deadline", { mode: "timestamp" }),
    url: text("url"),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [uniqueIndex("tenders_source_source_id_idx").on(table.source, table.sourceId)]
);

export const companyProfile = sqliteTable("company_profile", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  industry: text("industry").notNull(),
  keywords: text("keywords", { mode: "json" }).$type<string[]>().notNull(),
  cpvCodes: text("cpv_codes", { mode: "json" }).$type<string[]>().notNull(),
  provinces: text("provinces", { mode: "json" }).$type<string[]>().notNull(),
  budgetMin: integer("budget_min"),
  budgetMax: integer("budget_max"),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const aiAssessments = sqliteTable(
  "ai_assessments",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    tenderId: integer("tender_id")
      .notNull()
      .references(() => tenders.id),
    profileHash: text("profile_hash").notNull(),
    fitScore: integer("fit_score").notNull(),
    worthApplying: text("worth_applying", { enum: ["tak", "ostrożnie", "nie"] }).notNull(),
    summary: text("summary").notNull(),
    reasoning: text("reasoning").notNull(),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [uniqueIndex("ai_assessments_tender_profile_idx").on(table.tenderId, table.profileHash)]
);

export type Tender = typeof tenders.$inferSelect;
export type NewTender = typeof tenders.$inferInsert;
export type CompanyProfile = typeof companyProfile.$inferSelect;
export type NewCompanyProfile = typeof companyProfile.$inferInsert;
export type AiAssessment = typeof aiAssessments.$inferSelect;
export type NewAiAssessment = typeof aiAssessments.$inferInsert;
