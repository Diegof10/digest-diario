"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { GUIA_CAMPANA_CREADA, TEXTO_CAMPANA_CREADA } from "@/lib/mi-campana/navegacion";

export default function AvisoCampanaCreada({ campanaId }: { campanaId: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [visible, setVisible] = useState(true);
  if (!visible) return null;
  return (
    <div className="mc-aviso" role="status">
      <div>
        <strong>{TEXTO_CAMPANA_CREADA}</strong>
        <p>
          {GUIA_CAMPANA_CREADA}{" "}
          <Link href={`/mi-campana/${campanaId}/establecimientos`}>Ir a campos y lotes</Link>
        </p>
      </div>
      <button
        type="button"
        className="mc-btn mc-btn-ghost"
        onClick={() => {
          setVisible(false);
          router.replace(pathname);
        }}
      >
        Cerrar
      </button>
    </div>
  );
}
