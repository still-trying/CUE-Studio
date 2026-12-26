import { PageHeader } from "@/components/layout/PageHeader";
import { SavedList } from "@/components/saved/SavedList";

export default function SavedPage() {
  return (
    <>
      <PageHeader title="Saved" subtitle="Titles, descriptions, hashtags and directions you kept." />
      <SavedList />
    </>
  );
}
