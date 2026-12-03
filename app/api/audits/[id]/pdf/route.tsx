import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { AuditReportDocument, type AuditReportData } from "@/lib/pdf/AuditReportDocument";
import type { AuditFindingRow, AuditItemRow, AuditRow, OutletRow, ProfileRow } from "@/types/audit";

const SIGNED_URL_TTL_SECONDS = 300;

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const authed = await createClient();
  const {
    data: { user },
  } = await authed.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();

  const { data: audit, error: auditError } = await supabase
    .from("audits")
    .select("*")
    .eq("id", id)
    .single<AuditRow>();

  if (auditError || !audit) {
    return NextResponse.json({ error: "Audit not found" }, { status: 404 });
  }

  const [{ data: outlet }, { data: inspector }, { data: items }, { data: findings }] = await Promise.all([
    supabase.from("outlets").select("*").eq("id", audit.outlet_id).single<OutletRow>(),
    supabase.from("profiles").select("*").eq("id", audit.inspector_id).single<ProfileRow>(),
    supabase.from("audit_items").select("*").eq("audit_id", id).returns<AuditItemRow[]>(),
    supabase
      .from("audit_findings")
      .select("*")
      .eq("audit_id", id)
      .order("sort_order")
      .returns<AuditFindingRow[]>(),
  ]);

  async function signedUrl(bucket: "photos", path: string | null) {
    if (!path) return null;
    const { data } = await supabase.storage.from(bucket).createSignedUrl(path, SIGNED_URL_TTL_SECONDS);
    return data?.signedUrl ?? null;
  }

  const findingsWithPhotos = await Promise.all(
    (findings ?? []).map(async (f) => ({
      ...f,
      photoUrl: await signedUrl("photos", f.photo_path),
    }))
  );

  const data: AuditReportData = {
    audit,
    outlet: outlet ?? null,
    inspectorName: inspector?.full_name ?? "",
    items: items ?? [],
    findings: findingsWithPhotos,
  };

  const buffer = await renderToBuffer(<AuditReportDocument data={data} />);

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${outlet?.code ?? id} Audit Report_${audit.inspection_date.slice(8, 10)}${audit.inspection_date.slice(5, 7)}${audit.inspection_date.slice(0, 4)}.pdf"`,
    },
  });
}
