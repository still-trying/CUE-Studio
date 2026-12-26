import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex max-w-[640px] flex-col gap-4">
      <h1 className="text-[32px] leading-10 font-semibold">Page not found</h1>
      <p className="text-muted-foreground">That page does not exist.</p>
      <Link href="/" className="inline-flex h-11 w-fit items-center rounded-md bg-primary px-4 font-medium text-primary-foreground hover:bg-primary/90">
        Go to Create
      </Link>
    </div>
  );
}
