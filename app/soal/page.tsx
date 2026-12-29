import { Suspense } from "react";
import { BankClient } from "@/components/synapse/BankClient";

export default function SoalPage() {
  return (
    <Suspense fallback={null}>
      <BankClient />
    </Suspense>
  );
}
