"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search } from "lucide-react";
import styles from "./add-policy-reference.module.css";
import { usePolicySelection } from "@/components/customer-portal/customer-policy-selections";

export type FloatingPolicyOption = { value: string; label: string };

export function FloatingPolicySelect({
  label, name, value, options, onChange, placeholder, className,
}: {
  label: string;
  name: "insurer" | "type";
  value: string;
  options: FloatingPolicyOption[];
  onChange: (next: string) => void;
  placeholder: string;
  className: string;
}) {
  const id = useId();
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [position, setPosition] = useState<{ top: number; left: number; width: number; maxHeight: number } | null>(null);
  const selectedLabel = options.find(option => option.value === value)?.label ?? "";
  const matches = options.filter(option => option.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));

  const placeMenu = useCallback(() => {
    const rect = anchorRef.current?.getBoundingClientRect();
    if (!rect) return;
    const gap = 5;
    const bottom = rect.bottom + gap;
    const available = Math.max(0, window.innerHeight - bottom - 8);
    const width = Math.min(rect.width, window.innerWidth - 16);
    setPosition({
      top: bottom,
      left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)),
      width,
      maxHeight: Math.min(240, available),
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    placeMenu();
    const outside = (event: PointerEvent | FocusEvent) => {
      if (!(event.target instanceof Node)) return;
      if (!rootRef.current?.contains(event.target) && !menuRef.current?.contains(event.target)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    window.addEventListener("resize", placeMenu);
    window.addEventListener("scroll", placeMenu, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      window.removeEventListener("resize", placeMenu);
      window.removeEventListener("scroll", placeMenu, true);
    };
  }, [open, placeMenu]);

  function choose(next: string) {
    onChange(next);
    setQuery("");
    setOpen(false);
    inputRef.current?.focus();
  }

  return <div ref={rootRef} className={styles.floatingField}>
    <label htmlFor={id} className={styles.floatingLabel}>{label}</label>
    <div ref={anchorRef} className={styles.floatingInputAnchor}>
      <input
        ref={inputRef}
        id={id}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-required="true"
        autoComplete="off"
        className={className}
        placeholder={placeholder}
        value={open ? query : selectedLabel}
        onFocus={() => { setOpen(true); placeMenu(); }}
        onChange={event => { setQuery(event.target.value); setOpen(true); }}
        onKeyDown={event => {
          if (event.key === "Escape") { setOpen(false); setQuery(""); }
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setOpen(true);
            requestAnimationFrame(() => document.getElementById(listId)?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus());
          }
          if (event.key === "Enter" && open) {
            event.preventDefault();
            if (matches.length === 1) choose(matches[0].value);
          }
        }}
      />
      <button type="button" className={styles.floatingToggle} aria-label={`Toggle ${label} options`} onClick={() => { if (open) { setOpen(false); setQuery(""); } else { inputRef.current?.focus(); setOpen(true); } }}>
        <ChevronDown size={15} aria-hidden="true"/>
      </button>
    </div>
    <select
      className={styles.floatingNativeSelect}
      name={name}
      aria-label={label}
      required
      tabIndex={-1}
      value={value}
      onChange={event => onChange(event.target.value)}
      onInvalid={() => { setOpen(true); inputRef.current?.focus(); }}
    >
      <option value="">{placeholder}</option>
      {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
    {open && position && position.maxHeight > 0 && createPortal(
      <div
        ref={menuRef}
        id={listId}
        role="listbox"
        aria-label={label}
        className={styles.floatingOptions}
        style={{ position: "fixed", top: position.top, left: position.left, width: position.width, maxHeight: position.maxHeight }}
        onKeyDown={event => {
          if (event.key === "Escape") { event.preventDefault(); setOpen(false); setQuery(""); inputRef.current?.focus(); }
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"));
            const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
            if (buttons.length) buttons[(index + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length]?.focus();
          }
          if (event.key === "Tab") { setOpen(false); setQuery(""); }
        }}
      >
        {matches.length ? matches.map(option => <button type="button" key={option.value} role="option" aria-selected={option.value === value} onClick={() => choose(option.value)}>
          <span>{option.label}</span>{option.value === value ? <Check size={15} aria-hidden="true"/> : null}
        </button>) : <p role="status">No matching options</p>}
      </div>,
      document.body
    )}
  </div>;
}

/** Page-scoped presentation; retains the canonical provider's product type values. */
export function PolicyProductSearchField() {
  const { products, product, setProduct } = usePolicySelection();
  return <FloatingPolicySelect
    label="Policy Type (Product) *"
    name="type"
    value={product}
    options={products.map(item => ({ value: item, label: item }))}
    onChange={setProduct}
    placeholder="Select product"
    className={styles.productSearchInput}
  />;
}
