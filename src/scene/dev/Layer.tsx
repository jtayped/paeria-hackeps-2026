import type { ReactNode } from "react";
import { useDev, type LayerId } from "@/game/dev-view";

/** Groups one feature of the place so the dev view can hide it and tell what a click hit. `name` tells props apart. */
export function Layer({ id, name, children }: { id: LayerId; name?: string; children: ReactNode }) {
  const visible = useDev((s) => !s.hidden.includes(id));
  return (
    <group visible={visible} userData={{ layer: id, name }}>
      {children}
    </group>
  );
}
