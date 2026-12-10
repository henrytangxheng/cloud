import ManagePanel from "@/components/ManagePanel";

type Props = {
  params: Promise<{ code: string }>;
};

export default async function ManagePage({ params }: Props) {
  const { code } = await params;
  return <ManagePanel code={code} />;
}
