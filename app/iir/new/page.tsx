"use client";

import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import ProtectedRoute from "@/components/ProtectedRoute";
import PageTitle from "@/components/PageTitle";
import IirEditor from "@/components/iir/IirEditor";

function NewIir() {
  const router = useRouter();
  const ficc = useSearchParams().get("ficc") ?? undefined;
  return (
    <>
      <PageTitle section="IIR" title="New Report" />
      <IirEditor key={ficc ?? "new"} variant="mobile" incidentId={ficc} onSaved={(id) => router.replace(`/iir/${id}`)} />
    </>
  );
}

export default function NewIirPage() {
  return (
    <ProtectedRoute>
      <Suspense fallback={null}>
        <NewIir />
      </Suspense>
    </ProtectedRoute>
  );
}
