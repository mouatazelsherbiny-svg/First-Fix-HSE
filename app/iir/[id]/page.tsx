"use client";

import { useParams } from "next/navigation";
import ProtectedRoute from "@/components/ProtectedRoute";
import PageTitle from "@/components/PageTitle";
import IirEditor from "@/components/iir/IirEditor";

/** Open one report. Who can read it is decided by the database: the person who filed it, and the IIR managers. */
export default function EditIirPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <ProtectedRoute>
      <PageTitle section="IIR" title="Incident Investigation Report" />
      <IirEditor key={id} id={id} variant="mobile" />
    </ProtectedRoute>
  );
}
