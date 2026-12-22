"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function HandToggle({ initial }: { initial: "left" | "right" }) {
  const router = useRouter();
  const [hand, setHand] = useState(initial);
  function pick(h: "left" | "right") {
    setHand(h);
    document.cookie = `mc_hand=${h}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }
  return (
    <div className="seg" role="group" aria-label="Mano con la que usas el móvil" style={{ maxWidth: 360 }}>
      <button type="button" aria-pressed={hand === "left"} onClick={() => pick("left")}>Zurdo</button>
      <button type="button" aria-pressed={hand === "right"} onClick={() => pick("right")}>Diestro</button>
    </div>
  );
}
