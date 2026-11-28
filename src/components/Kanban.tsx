import { useState, type ReactNode } from "react";
import { DndContext, DragOverlay, PointerSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { cn } from "@/lib/utils";

interface Col { id: string; nazev: string; barva: string }

function Sloupec({ col, count, children, footer }: { col: Col; count: number; children: ReactNode; footer?: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: col.id });
  return (
    <div ref={setNodeRef} className={cn("flex w-[78vw] shrink-0 snap-start flex-col rounded-xl border bg-muted/40 sm:w-72", isOver && "ring-2 ring-primary/50")}>
      <div className="flex items-center gap-2 px-3 py-2.5">
        <span className="size-2.5 rounded-full" style={{ background: col.barva }} />
        <span className="text-sm font-semibold">{col.nazev}</span>
        <span className="ml-auto rounded-full bg-card px-2 text-xs text-muted-foreground">{count}</span>
      </div>
      <div className="flex min-h-24 flex-1 flex-col gap-2 px-2 pb-2">{children}</div>
      {footer && <div className="border-t px-3 py-2 text-xs text-muted-foreground">{footer}</div>}
    </div>
  );
}

function Karta({ id, children, onClick }: { id: string; children: ReactNode; onClick: () => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id });
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} onClick={onClick}
      className={cn("cursor-grab touch-manipulation rounded-lg border bg-card p-3 text-sm shadow-xs transition hover:border-primary/40 active:cursor-grabbing", isDragging && "opacity-30")}>
      {children}
    </div>
  );
}

export function Kanban<T extends { id: string; faze: string }>({
  sloupce, items, karta, onMove, onOpen, souhrn,
}: {
  sloupce: Col[];
  items: T[];
  karta: (t: T) => ReactNode;
  onMove: (t: T, faze: string) => void;
  onOpen: (t: T) => void;
  souhrn?: (items: T[]) => ReactNode;
}) {
  const [aktivni, setAktivni] = useState<T | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 6 } }),
  );
  const konec = (e: DragEndEvent) => {
    setAktivni(null);
    const t = items.find((x) => x.id === e.active.id);
    const cil = e.over?.id as string | undefined;
    if (t && cil && cil !== t.faze) onMove(t, cil);
  };
  return (
    <DndContext sensors={sensors} onDragStart={(e) => setAktivni(items.find((x) => x.id === e.active.id) ?? null)} onDragEnd={konec} onDragCancel={() => setAktivni(null)}>
      <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-4 md:-mx-8 md:px-8">
        {sloupce.map((c) => {
          const v = items.filter((i) => i.faze === c.id);
          return (
            <Sloupec key={c.id} col={c} count={v.length} footer={souhrn && v.length ? souhrn(v) : undefined}>
              {v.map((i) => (
                <Karta key={i.id} id={i.id} onClick={() => onOpen(i)}>{karta(i)}</Karta>
              ))}
            </Sloupec>
          );
        })}
      </div>
      <DragOverlay>{aktivni ? <div className="w-72 rotate-2 rounded-lg border bg-card p-3 text-sm shadow-lg">{karta(aktivni)}</div> : null}</DragOverlay>
    </DndContext>
  );
}
