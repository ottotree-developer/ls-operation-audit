export type ItemStatus = "ok" | "fail" | "na";

export interface ChecklistItemDef {
  key: string;
  label: string;
  description: string;
}

export interface ChecklistSubsectionDef {
  key: string;
  label: string;
  items: ChecklistItemDef[];
}

export type SectionKey = "A" | "B";

export interface ChecklistSectionDef {
  key: SectionKey;
  label: string;
  subsections: ChecklistSubsectionDef[];
}
