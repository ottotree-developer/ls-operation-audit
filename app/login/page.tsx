import { LoginForm } from "./LoginForm";
import { LsOpsMark } from "@/components/LsOpsMark";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm mb-8 text-center">
        <LsOpsMark size={56} className="mx-auto mb-4 block" />
        <p className="lbl">Loud Speaker · Operations</p>
        <h1 className="text-[30px] font-bold leading-tight mt-1">LS Operation Audit</h1>
        <p className="text-sm text-neutral-500 mt-1.5">Sign in to start or resume an audit</p>
      </div>
      <LoginForm initialError={error} />
    </div>
  );
}
