import DrawRoom from "@/components/DrawRoom";

type Props = {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ t?: string }>;
};

export default async function ManagePage({ params, searchParams }: Props) {
  const { code } = await params;
  const { t } = await searchParams;
  return <DrawRoom code={code} hostToken={t ?? null} manageMode />;
}
