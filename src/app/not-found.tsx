import Link from "next/link";

export default function NotFound() {
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-bold">পাতাটি নেই <span lang="en">/ Page not found</span></h1>
      <Link href="/analyze" className="text-primary underline">যাচাই পাতায় যান <span lang="en">/ Go to the checker</span></Link>
    </div>
  );
}
