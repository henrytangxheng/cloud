import ManagePanel from "@/components/ManagePanel";

type Props = {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ t?: string }>;
};

export default async function ManagePage({ params, searchParams }: Props) {
  const { code } = await params;
  const { t } = await searchParams;
  if (!t) {
    return (
      <main className="app-shell">
        <h1 className="brand">抽签管理</h1>
        <p className="error">缺少管理令牌，无法进入管理页。</p>
      </main>
    );
  }
  return <ManagePanel code={code} hostToken={t} />;
}
