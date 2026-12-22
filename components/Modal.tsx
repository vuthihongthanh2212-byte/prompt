"use client";
import { useEffect, useRef } from "react";

export default function Modal({ title, wide, onClose, children }: { title: string; wide?: boolean; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog ref={ref} className={wide ? "wide" : ""} aria-label={title} onCancel={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); onClose(); } }}>
      <header><h2>{title}</h2><button type="button" onClick={onClose}>Đóng</button></header>
      {children}
    </dialog>
  );
}
