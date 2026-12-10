import DrawRoom from "@/components/DrawRoom";

type Props = { params: Promise<{ code: string }> };

export default async function DrawPage({ params }: Props) {
  const { code } = await params;
  return <DrawRoom code={code} />;
}
