import { Document, Page, View, Text, Image } from "@react-pdf/renderer";
import { styles, OK_GREEN, WARN_AMBER, FAIL_RED } from "./styles";
import { CHECKLIST_TEMPLATE, CHECKLIST_VERSION } from "@/lib/checklist-template";
import { gradeTone } from "@/lib/checklist/scoring";
import { AUDIT_TYPE_LABEL, auditTypeOf } from "@/lib/audit-types";
import type { AuditFindingRow, AuditItemRow, AuditRow, OutletRow } from "@/types/audit";

const GRADE_COLOR = { ok: OK_GREEN, warn: WARN_AMBER, fail: FAIL_RED, muted: "#9B9A97" } as const;

export interface AuditReportData {
  audit: AuditRow;
  outlet: OutletRow | null;
  inspectorName: string;
  items: AuditItemRow[];
  findings: (AuditFindingRow & { photoUrl?: string | null })[];
}

function StatusBadge({ status }: { status: AuditItemRow["status"] }) {
  if (status === "ok") return <Text style={styles.statusOk}>OK</Text>;
  if (status === "fail") return <Text style={styles.statusFail}>NOT COMPLIED</Text>;
  if (status === "na") return <Text style={styles.statusNa}>N/A</Text>;
  return <Text style={styles.statusNa}>—</Text>;
}

export function AuditReportDocument({ data }: { data: AuditReportData }) {
  const { audit, outlet, inspectorName, items, findings } = data;
  const itemByKey = Object.fromEntries(items.map((i) => [i.item_key, i]));
  const adhoc = auditTypeOf(audit) === "adhoc";
  const rectifiedCount = findings.filter((f) => f.rectified).length;
  const dues = [...new Set(findings.map((f) => f.target_date).filter(Boolean) as string[])].sort();
  const fmtDue = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  const dueText = findings.length === 0 ? null : dues.length === 0 ? "No due date set" : dues.length === 1 ? fmtDue(dues[0]) : `${fmtDue(dues[0])} – ${fmtDue(dues[dues.length - 1])}`;

  return (
    <Document title={`LS Operation Audit - ${outlet?.name ?? outlet?.code ?? ""} - ${audit.inspection_date}`}>
      <Page size="A4" style={styles.page} wrap>
        <View style={styles.headerBar} fixed />
        <Text style={styles.title}>LS Operation Audit</Text>
        <Text style={styles.subtitle}>
          {CHECKLIST_VERSION} · Standard Operating Procedure
        </Text>

        <View style={styles.metaRow}>
          <View style={styles.metaCell}>
            <Text style={styles.metaLabel}>Outlet</Text>
            <Text style={styles.metaValue}>{outlet?.name || outlet?.code || "—"}</Text>
          </View>
          <View style={styles.metaCell}>
            <Text style={styles.metaLabel}>Audit Type</Text>
            <Text style={styles.metaValue}>{AUDIT_TYPE_LABEL[auditTypeOf(audit)]}</Text>
          </View>
          <View style={styles.metaCell}>
            <Text style={styles.metaLabel}>Inspection Date</Text>
            <Text style={styles.metaValue}>{audit.inspection_date}</Text>
          </View>
          <View style={styles.metaCell}>
            <Text style={styles.metaLabel}>PIC on Duty</Text>
            <Text style={styles.metaValue}>{audit.pic_on_duty || "—"}</Text>
          </View>
          <View style={styles.metaCell}>
            <Text style={styles.metaLabel}>Inspection By</Text>
            <Text style={styles.metaValue}>{inspectorName || "—"}</Text>
          </View>
        </View>

        {dueText && (
          <View style={{ marginBottom: 10, padding: 7, borderWidth: 1, borderColor: dues.length ? "#C2412F" : "#E9E9E7", borderRadius: 4, flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={{ fontSize: 9, fontFamily: "Helvetica-Bold" }}>Rectification due date (Section C findings)</Text>
            <Text style={{ fontSize: 9, fontFamily: "Helvetica-Bold", color: dues.length ? "#C2412F" : "#9B9A97" }}>{dueText}</Text>
          </View>
        )}

        {(adhoc ? [] : CHECKLIST_TEMPLATE).map((section) => (
          <View key={section.key} break={section.key === "B"}>
            <Text style={styles.sectionBar}>
              Section {section.key} · {section.label}
            </Text>
            {section.subsections.map((sub) => {
              const subsectionNotAvailable =
                sub.items.length > 0 && sub.items.every((item) => itemByKey[item.key]?.status === "na");
              return (
                <View key={sub.key} wrap={false} style={{ marginBottom: 8 }}>
                  <Text style={styles.subsectionBar}>
                    {sub.label}
                    {subsectionNotAvailable ? " — Not Available" : ""}
                  </Text>
                  {subsectionNotAvailable ? (
                    <View style={[styles.table, { padding: 6 }]}>
                      <Text style={{ fontSize: 8, color: "#9B9A97" }}>
                        Not available at this outlet — excluded from scoring.
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.table}>
                      {sub.items.map((item, idx) => {
                        const row = itemByKey[item.key];
                        return (
                          <View
                            key={item.key}
                            style={[styles.row, idx === sub.items.length - 1 ? styles.rowLast : {}]}
                          >
                            <View style={styles.colItem}>
                              <Text style={styles.itemLabel}>{item.label}</Text>
                              <Text style={styles.itemDesc}>{item.description}</Text>
                            </View>
                            <View style={styles.colStatus}>
                              <StatusBadge status={row?.status ?? null} />
                            </View>
                            <View style={styles.colRemarks}>
                              <Text style={{ fontSize: 8 }}>{row?.remarks || ""}</Text>
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        ))}

        <View style={styles.summaryBox} wrap={false}>
          <Text style={styles.summaryHeader}>Sign-off · Inspection Summary</Text>
          {adhoc ? (
            <View style={styles.summaryRow}>
              <View style={styles.summaryStat}>
                <Text style={styles.summaryStatValue}>{findings.length}</Text>
                <Text style={styles.summaryStatLabel}>Findings</Text>
              </View>
              <View style={styles.summaryStat}>
                <Text style={[styles.summaryStatValue, { color: "#2E8B63" }]}>{rectifiedCount}</Text>
                <Text style={styles.summaryStatLabel}>Rectified</Text>
              </View>
              <View style={[styles.summaryStat, { borderRightWidth: 0 }]}>
                <Text style={[styles.summaryStatValue, { color: "#C2412F" }]}>{findings.length - rectifiedCount}</Text>
                <Text style={styles.summaryStatLabel}>Pending</Text>
              </View>
            </View>
          ) : (
          <View style={styles.summaryRow}>
            <View style={styles.summaryStat}>
              <Text style={styles.summaryStatValue}>{audit.items_checked}</Text>
              <Text style={styles.summaryStatLabel}>Items Checked</Text>
            </View>
            <View style={styles.summaryStat}>
              <Text style={[styles.summaryStatValue, { color: "#2E8B63" }]}>{audit.items_ok}</Text>
              <Text style={styles.summaryStatLabel}>Items OK</Text>
            </View>
            <View style={styles.summaryStat}>
              <Text style={[styles.summaryStatValue, { color: "#C2412F" }]}>{audit.items_failed}</Text>
              <Text style={styles.summaryStatLabel}>Items Not Complied</Text>
            </View>
            <View style={[styles.summaryStat, { borderRightWidth: 0 }]}>
              <Text style={styles.summaryStatValue}>
                {audit.pass_rate != null ? `${audit.pass_rate}%` : "—"}
              </Text>
              <Text style={styles.summaryStatLabel}>Pass Rate</Text>
            </View>
          </View>
          )}
          {!adhoc && (
          <Text
            style={[styles.overallResult, { color: GRADE_COLOR[gradeTone(audit.overall_result)] }]}
          >
            Overall Result: {audit.overall_result ?? "—"}
          </Text>
          )}
        </View>

        {audit.general_remarks && (
          <View style={{ marginTop: 10 }} wrap={false}>
            <Text style={{ fontSize: 8, fontFamily: "Helvetica-Bold", marginBottom: 2 }}>
              General Remarks / Follow-up Actions
            </Text>
            <Text style={{ fontSize: 8.5 }}>{audit.general_remarks}</Text>
          </View>
        )}

        <View style={styles.signBlock} wrap={false}>
          <View style={styles.signCol}>
            <Text style={{ fontSize: 8, fontFamily: "Helvetica-Bold" }}>
              {audit.inspected_by_name || "—"}
            </Text>
            <Text style={{ fontSize: 7, color: "#9B9A97" }}>
              Inspected By — {audit.inspected_at ? new Date(audit.inspected_at).toLocaleDateString() : ""}
            </Text>
          </View>
          <View style={styles.signCol}>
            <Text style={{ fontSize: 8, fontFamily: "Helvetica-Bold" }}>
              {audit.verified_by_name || "—"}
            </Text>
            <Text style={{ fontSize: 7, color: "#9B9A97" }}>
              Verified By (PIC) — {audit.verified_at ? new Date(audit.verified_at).toLocaleDateString() : ""}
            </Text>
          </View>
        </View>
      </Page>

      {findings.length > 0 && (
        <Page size="A4" style={styles.page}>
          <View style={styles.headerBar} fixed />
          <Text style={styles.sectionBar}>Section C · Photo Evidence Log</Text>
          <Text style={{ fontSize: 9, fontFamily: "Helvetica-Bold", marginBottom: 6, color: dues.length ? "#C2412F" : "#9B9A97" }}>
            Rectification due date: {dueText}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" }}>
            {findings.map((f, index) => (
              <View key={f.id} style={[styles.findingCard, { width: "48%" }]} wrap={false}>
                {f.photoUrl && (
                  // eslint-disable-next-line jsx-a11y/alt-text -- @react-pdf/renderer's Image, not an <img>
                  <Image src={f.photoUrl} style={styles.findingPhoto} />
                )}
                <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 9.5, marginBottom: 3 }}>
                  #{index + 1} {f.finding_title || "Untitled finding"}
                </Text>
                {f.area_location && (
                  <Text style={{ fontSize: 7.5, marginBottom: 2 }}>Area / Location: {f.area_location}</Text>
                )}
                {f.required_action && (
                  <Text style={{ fontSize: 7.5, marginBottom: 2 }}>Required Action: {f.required_action}</Text>
                )}
                {f.target_date && <Text style={{ fontSize: 7.5, marginBottom: 2, color: "#C2412F" }}>Due: {fmtDue(f.target_date)}</Text>}
                <View style={{ flexDirection: "row", justifyContent: "flex-end", marginTop: 4 }}>
                  <Text
                    style={{
                      fontSize: 7,
                      fontFamily: "Helvetica-Bold",
                      color: f.rectified ? "#2E8B63" : "#B8600F",
                    }}
                  >
                    {f.rectified
                      ? `RECTIFIED${f.rectified_date ? ` (${f.rectified_date})` : ""}`
                      : "PENDING"}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </Page>
      )}
    </Document>
  );
}
