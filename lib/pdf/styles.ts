import { StyleSheet } from "@react-pdf/renderer";

export const BRAND_RED = "#37352F";
export const BRAND_DARK = "#37352F";
export const OK_GREEN = "#2E8B63";
export const WARN_AMBER = "#B8600F";
export const FAIL_RED = "#C2412F";

export const styles = StyleSheet.create({
  page: {
    fontFamily: "Helvetica",
    fontSize: 9,
    padding: 32,
    color: "#37352F",
  },
  headerBar: {
    height: 4,
    backgroundColor: BRAND_RED,
    marginBottom: 12,
  },
  title: {
    fontSize: 18,
    fontFamily: "Helvetica-Bold",
    marginBottom: 2,
  },
  subtitle: {
    fontSize: 9,
    color: "#787774",
    marginBottom: 12,
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "#E9E9E7",
    borderRadius: 7,
    padding: 10,
    marginBottom: 16,
  },
  metaCell: {
    flexGrow: 1,
  },
  metaLabel: {
    fontSize: 7,
    color: "#9B9A97",
    textTransform: "uppercase",
    marginBottom: 2,
  },
  metaValue: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
  },
  sectionBar: {
    backgroundColor: BRAND_RED,
    color: "#ffffff",
    padding: 6,
    borderRadius: 5,
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    textTransform: "uppercase",
    marginTop: 14,
    marginBottom: 8,
  },
  subsectionBar: {
    backgroundColor: BRAND_DARK,
    color: "#ffffff",
    padding: 5,
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    marginBottom: 0,
  },
  table: {
    borderWidth: 1,
    borderColor: "#E9E9E7",
    marginBottom: 10,
  },
  row: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#F1F1EF",
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  rowLast: {
    borderBottomWidth: 0,
  },
  colItem: { width: "36%" },
  colStatus: { width: "20%", textAlign: "center" },
  colRemarks: { width: "44%" },
  itemLabel: { fontFamily: "Helvetica-Bold", fontSize: 8.5 },
  itemDesc: { fontSize: 7, color: "#9B9A97" },
  statusOk: { color: OK_GREEN, fontFamily: "Helvetica-Bold", fontSize: 7.5 },
  statusFail: { color: FAIL_RED, fontFamily: "Helvetica-Bold", fontSize: 7.5 },
  statusNa: { color: "#aaaaaa", fontSize: 7.5 },
  summaryBox: {
    borderWidth: 1,
    borderColor: "#E9E9E7",
    borderRadius: 7,
    marginTop: 16,
  },
  summaryHeader: {
    backgroundColor: BRAND_DARK,
    color: "#ffffff",
    padding: 6,
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    textTransform: "uppercase",
  },
  summaryRow: {
    flexDirection: "row",
  },
  summaryStat: {
    flex: 1,
    padding: 8,
    borderRightWidth: 1,
    borderRightColor: "#F1F1EF",
    alignItems: "center",
  },
  summaryStatValue: {
    fontSize: 14,
    fontFamily: "Helvetica-Bold",
  },
  summaryStatLabel: {
    fontSize: 6.5,
    color: "#9B9A97",
    textTransform: "uppercase",
    marginTop: 2,
  },
  overallResult: {
    textAlign: "center",
    padding: 6,
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
  },
  signBlock: {
    flexDirection: "row",
    marginTop: 20,
    gap: 20,
  },
  signCol: {
    flex: 1,
  },
  findingCard: {
    borderWidth: 1,
    borderColor: "#E9E9E7",
    borderRadius: 7,
    padding: 8,
    marginBottom: 10,
  },
  findingPhoto: {
    width: "100%",
    height: 130,
    objectFit: "contain",
    backgroundColor: "#F7F7F5",
    marginBottom: 6,
    borderRadius: 5,
  },
});
