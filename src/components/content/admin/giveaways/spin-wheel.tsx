'use client';

import { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import './spin-wheel.css';

type WheelParticipant = { uid: string; name: string };

export interface SpinWheelSelection {
  spinId: string;
  winnerNumber: number;
  selectedName: string;
  selectedIndex: number;
  participantOrder: WheelParticipant[];
}

export function SpinWheelOverlay({
  selection,
  onClose,
  onConfirm,
}: {
  selection: SpinWheelSelection | null;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    setStarted(false);
    setFinished(false);
    if (!selection) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setStarted(true);
      setFinished(true);
      return;
    }
    const frame = window.requestAnimationFrame(() => setStarted(true));
    const timer = window.setTimeout(() => setFinished(true), 7200);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [selection]);

  if (!selection) return null;
  if (!Number.isInteger(selection.selectedIndex)
    || selection.selectedIndex < 0
    || selection.selectedIndex >= selection.participantOrder.length
    || selection.participantOrder[selection.selectedIndex]?.name !== selection.selectedName) {
    return <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-background/95 px-4 py-8 text-foreground" role="dialog" aria-modal="true" aria-labelledby="giveaway-spin-title">
      <h2 id="giveaway-spin-title" className="text-xl font-semibold">Winner {selection.winnerNumber}</h2>
      <p className="mt-4 text-sm text-muted-foreground">{selection.selectedName} was selected by the server. The wheel animation is unavailable.</p>
      <div className="mt-5 flex gap-3"><Button variant="outline" onClick={onClose}>Keep pending</Button><Button onClick={onConfirm}><Check className="mr-2 h-4 w-4" />Confirm winner</Button></div>
    </div>;
  }
  const count = selection.participantOrder.length;
  const safeCount = Math.max(count, 1);
  const segment = 360 / safeCount;
  const targetRotation = 360 * 6 - selection.selectedIndex * segment - segment / 2;
  const wheelBackground = `conic-gradient(${selection.participantOrder.map((_, index) => `${index % 2 === 0 ? 'var(--primary)' : 'var(--muted)'} ${index * segment}deg ${(index + 1) * segment}deg`).join(', ')})`;

  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-y-auto bg-background/95 px-4 py-8 text-foreground backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="giveaway-spin-title">
      <div className="flex w-full max-w-4xl items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <p className="text-xs font-semibold uppercase text-muted-foreground">EMPIRIAL · Live draw</p>
          <h2 id="giveaway-spin-title" className="mt-1 text-xl font-semibold">Winner {selection.winnerNumber}</h2>
        </div>
        <Button variant="ghost" size="icon" aria-label="Close wheel" onClick={onClose}><X className="h-5 w-5" /></Button>
      </div>

      <div className="relative my-8 aspect-square w-[min(78vw,420px)]">
        <div className="absolute left-1/2 top-0 z-10 h-0 w-0 -translate-x-1/2 border-x-[14px] border-t-[26px] border-x-transparent border-t-destructive" aria-hidden="true" />
        <div
          className="giveaway-wheel absolute inset-0 overflow-hidden rounded-full border-8 border-border shadow-xl"
          style={{ transform: `rotate(${started ? targetRotation : 0}deg)`, backgroundImage: wheelBackground }}
          aria-label={`${count} participants in the draw`}
        >
          {selection.participantOrder.map((participant, index) => {
            const angle = (index + 0.5) * segment;
            return <span key={participant.uid} className="absolute left-1/2 top-1/2 max-w-[34%] -translate-x-1/2 -translate-y-1/2 overflow-hidden text-ellipsis whitespace-nowrap text-center text-[10px] font-semibold text-primary-foreground" style={{ transform: `translate(-50%, -50%) rotate(${angle}deg) translateY(-${Math.min(150, count > 18 ? 122 : 145)}px) rotate(${-angle}deg)` }}>{participant.name}</span>;
          })}
        </div>
        <div className="absolute left-1/2 top-1/2 z-10 flex size-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-4 border-background bg-foreground text-background"><span className="text-xs font-bold">DRAW</span></div>
      </div>

      <div className="w-full max-w-xl border-t border-border pt-5 text-center">
        <p className="text-sm text-muted-foreground">{finished ? 'Selected from the verified eligible entries' : `${count} eligible participants · Drawing…`}</p>
        <p className="mt-2 min-h-9 text-2xl font-bold">{finished ? selection.selectedName : ' '}</p>
        {finished ? <div className="mt-4 flex justify-center gap-3"><Button variant="outline" onClick={onClose}>Keep pending</Button><Button onClick={onConfirm}><Check className="mr-2 h-4 w-4" />Confirm winner</Button></div> : null}
      </div>
    </div>
  );
}