import { PageHeader } from "@/components/layout/PageHeader";
import { ProfileForm } from "@/components/profile/ProfileForm";

export default function ProfilePage() {
  return (
    <>
      <PageHeader title="Studio Profile" subtitle="Set this once. Your links, tone and hashtags are used on every release kit." />
      <ProfileForm />
    </>
  );
}
