import { useState, useEffect, useRef } from "react";

export function RenameInput({
  initial,
  onConfirm,
  onCancel,
}: {
  initial: string;
  onConfirm: (v: string) => void;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => { ref.current?.select(); }, []);

  return (
    <input
      ref={ref}
      value={value}
      onChange={e => setValue(e.target.value)}
      onKeyDown={e => {
        if (e.key === "Enter") onConfirm(value.trim() || initial);
        if (e.key === "Escape") onCancel();
      }}
      onBlur={() => onConfirm(value.trim() || initial)}
      className="bg-slate-700 text-slate-100 text-sm rounded px-2 py-0.5 w-full outline-none border border-indigo-500"
      onClick={e => e.stopPropagation()}
    />
  );
}
