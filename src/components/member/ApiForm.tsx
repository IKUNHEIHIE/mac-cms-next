"use client";
/* eslint-disable @next/next/no-img-element */

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import MxIcon from "@/components/site/MxIcon";
import {
  safeMemberRedirect,
  validateFormFieldValue,
  type MemberFormFieldRule,
} from "@/lib/memberCenter";

export type Field = MemberFormFieldRule & {
  placeholder?: string;
  hint?: string;
  defaultValue?: string;
  options?: { value: string; label: string }[];
  hidden?: boolean;
  autoComplete?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  enterKeyHint?: React.HTMLAttributes<HTMLInputElement>["enterKeyHint"];
  disableTextCorrection?: boolean;
};

function EyeToggleIcon({ visible }: { visible: boolean }) {
  return visible ? (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-4 w-4"
    >
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <path d="m1 1 22 22" />
      <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
    </svg>
  ) : (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-4 w-4"
    >
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

/**
 * Accessible MXone JSON form backed by member API routes with interaction-timed
 * validation, password visibility toggles, and refreshable SVG math captcha.
 */
export default function ApiForm({
  action,
  fields,
  submitText = "提交",
  redirect,
  refresh,
  successMsg = "操作成功",
  className,
  captcha = false,
  ariaLabelledBy,
  resetOnSuccess = false,
}: {
  action: string;
  fields: Field[];
  submitText?: string;
  redirect?: string;
  refresh?: boolean;
  successMsg?: string;
  className?: string;
  captcha?: boolean;
  ariaLabelledBy?: string;
  resetOnSuccess?: boolean;
}) {
  const router = useRouter();
  const baseId = useId();
  const fieldRefs = useRef<Record<string, HTMLInputElement | HTMLSelectElement | null>>({});
  const captchaInputRef = useRef<HTMLInputElement | null>(null);
  const dirtyRef = useRef<Record<string, boolean>>({});

  const initialValues = () =>
    Object.fromEntries(fields.map((f) => [f.name, f.defaultValue ?? ""]));

  const [values, setValues] = useState<Record<string, string>>(initialValues);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showPwd, setShowPwd] = useState<Record<string, boolean>>({});
  const [status, setStatus] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [cap, setCap] = useState<{ token: string; svg: string } | null>(null);
  const [capAnswer, setCapAnswer] = useState("");
  const [capError, setCapError] = useState("");
  const [capDirty, setCapDirty] = useState(false);

  const refreshCaptcha = useCallback(async () => {
    try {
      const res = await fetch("/api/captcha", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (data.code === 1 && typeof data.token === "string" && typeof data.svg === "string") {
        setCap({ token: data.token, svg: data.svg });
        setCapAnswer("");
        setCapDirty(false);
        setCapError("");
      }
    } catch {
      // Allow retry via manual refresh button
    }
  }, []);

  useEffect(() => {
    if (!captcha) return;
    let active = true;
    fetch("/api/captcha", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data.code === 1 && typeof data.token === "string" && typeof data.svg === "string") {
          setCap({ token: data.token, svg: data.svg });
          setCapAnswer("");
          setCapDirty(false);
          setCapError("");
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [captcha]);

  function handleFieldChange(field: Field, nextVal: string) {
    const nextValues = { ...values, [field.name]: nextVal };
    dirtyRef.current[field.name] = true;
    setValues(nextValues);

    if (errors[field.name]) {
      const msg = validateFormFieldValue(field, nextVal, nextValues);
      setErrors((prev) => ({ ...prev, [field.name]: msg }));
    }

    // Re-validate any field that matches this field if it already displays an error
    for (const candidate of fields) {
      if (candidate.matchField === field.name && errors[candidate.name]) {
        const matchMsg = validateFormFieldValue(
          candidate,
          nextValues[candidate.name] ?? "",
          nextValues,
        );
        setErrors((prev) => ({ ...prev, [candidate.name]: matchMsg }));
      }
    }
  }

  function handleFieldBlur(field: Field) {
    if (!dirtyRef.current[field.name]) return;
    const msg = validateFormFieldValue(field, values[field.name] ?? "", values);
    setErrors((prev) => ({ ...prev, [field.name]: msg }));
  }

  function validateAll(): { valid: boolean; firstInvalidName: string | null } {
    const nextErrors: Record<string, string> = {};
    let firstInvalidName: string | null = null;

    for (const field of fields) {
      if (field.hidden) continue;
      const msg = validateFormFieldValue(field, values[field.name] ?? "", values);
      if (msg) {
        nextErrors[field.name] = msg;
        if (!firstInvalidName) firstInvalidName = field.name;
      }
    }

    let nextCapError = "";
    if (captcha && !capAnswer.trim()) {
      nextCapError = "请输入验证码计算结果";
      if (!firstInvalidName) firstInvalidName = "__captcha";
    }

    setErrors(nextErrors);
    setCapError(nextCapError);
    return { valid: !firstInvalidName, firstInvalidName };
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;

    const { valid, firstInvalidName } = validateAll();
    if (!valid) {
      setStatus(null);
      if (firstInvalidName === "__captcha") {
        captchaInputRef.current?.focus();
      } else if (firstInvalidName) {
        fieldRefs.current[firstInvalidName]?.focus();
      }
      return;
    }

    setBusy(true);
    setStatus(null);
    try {
      const payload = captcha
        ? {
            ...values,
            captcha_token: cap?.token || "",
            captcha_answer: capAnswer.trim(),
          }
        : values;

      const res = await fetch(action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.code === 0) {
        throw new Error(typeof data.msg === "string" && data.msg ? data.msg : "操作失败");
      }

      setStatus({
        text: typeof data.msg === "string" && data.msg ? data.msg : successMsg,
        ok: true,
      });

      if (resetOnSuccess) {
        dirtyRef.current = {};
        setValues(initialValues());
        setErrors({});
      }

      if (redirect) {
        const target =
          redirect === "/user/login" ? "/user/login" : safeMemberRedirect(redirect, "/user");
        router.push(target);
        router.refresh();
      } else if (refresh) {
        router.refresh();
      }
    } catch (err) {
      setStatus({
        text: err instanceof Error ? err.message : "操作失败",
        ok: false,
      });
      if (captcha) {
        void refreshCaptcha();
      }
    } finally {
      setBusy(false);
    }
  }

  const inputBaseClass =
    "min-h-11 w-full rounded-xl border bg-mx-soft/60 px-3.5 py-2 text-base sm:text-sm text-mx-text placeholder:text-mx-muted transition-colors focus:bg-mx-surface focus:outline-none focus-visible:ring-2";
  const captchaId = `${baseId}-captcha`;
  const captchaHintId = `${baseId}-captcha-hint`;
  const captchaErrorId = `${baseId}-captcha-error`;

  return (
    <form
      action={action}
      method="post"
      noValidate
      aria-labelledby={ariaLabelledBy}
      onSubmit={handleSubmit}
      className={["space-y-4", className ?? ""].filter(Boolean).join(" ")}
    >
      {fields.map((f, index) => {
        if (f.hidden) return null;
        const inputId = `${baseId}-${f.name}`;
        const hintId = `${baseId}-${f.name}-hint`;
        const errorId = `${baseId}-${f.name}-error`;
        const fieldError = errors[f.name] || "";
        const isPassword = f.type === "password";
        const isVisible = Boolean(showPwd[f.name]);
        const inputType = isPassword ? (isVisible ? "text" : "password") : f.type || "text";

        const describedByIds = [
          f.hint ? hintId : "",
          fieldError ? errorId : "",
        ].filter(Boolean);
        const describedBy = describedByIds.length ? describedByIds.join(" ") : undefined;
        const borderClass = fieldError
          ? "border-red-500 focus:border-red-500 focus-visible:ring-red-500/25"
          : "border-mx-border focus:border-mx-accent focus-visible:ring-mx-accent/30";

        const defaultEnterKeyHint =
          index === fields.length - 1 && !captcha ? "done" : "next";

        return (
          <div key={f.name} className="space-y-1.5">
            <label htmlFor={inputId} className="block text-sm font-medium text-mx-text">
              {f.label}
              {f.required ? (
                <span aria-hidden="true" className="ml-1 text-red-500">
                  *
                </span>
              ) : null}
            </label>

            {f.hint ? (
              <p id={hintId} className="text-xs text-mx-muted">
                {f.hint}
              </p>
            ) : null}

            {f.options ? (
              <select
                ref={(el) => {
                  fieldRefs.current[f.name] = el;
                }}
                id={inputId}
                name={f.name}
                value={values[f.name] ?? ""}
                required={f.required}
                aria-invalid={fieldError ? "true" : "false"}
                aria-describedby={describedBy}
                onChange={(e) => handleFieldChange(f, e.target.value)}
                onBlur={() => handleFieldBlur(f)}
                className={[inputBaseClass, borderClass].join(" ")}
              >
                {f.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            ) : (
              <div className="relative">
                <input
                  ref={(el) => {
                    fieldRefs.current[f.name] = el;
                  }}
                  id={inputId}
                  name={f.name}
                  type={inputType}
                  value={values[f.name] ?? ""}
                  required={f.required}
                  minLength={f.minLength}
                  maxLength={f.maxLength}
                  placeholder={f.placeholder}
                  autoComplete={f.autoComplete}
                  inputMode={f.inputMode}
                  enterKeyHint={f.enterKeyHint ?? defaultEnterKeyHint}
                  autoCorrect={f.disableTextCorrection ? "off" : undefined}
                  autoCapitalize={f.disableTextCorrection ? "none" : undefined}
                  spellCheck={f.disableTextCorrection ? false : undefined}
                  aria-invalid={fieldError ? "true" : "false"}
                  aria-describedby={describedBy}
                  onChange={(e) => handleFieldChange(f, e.target.value)}
                  onBlur={() => handleFieldBlur(f)}
                  className={[
                    inputBaseClass,
                    borderClass,
                    isPassword ? "pr-11" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                />
                {isPassword ? (
                  <button
                    type="button"
                    aria-pressed={isVisible}
                    aria-label={isVisible ? `隐藏${f.label}` : `显示${f.label}`}
                    onClick={() =>
                      setShowPwd((prev) => ({ ...prev, [f.name]: !prev[f.name] }))
                    }
                    className="absolute inset-y-1 right-1 inline-flex min-w-9 items-center justify-center rounded-lg text-mx-muted transition-colors hover:bg-mx-soft hover:text-mx-accent focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-mx-accent"
                  >
                    <EyeToggleIcon visible={isVisible} />
                  </button>
                ) : null}
              </div>
            )}

            {fieldError ? (
              <p
                id={errorId}
                className="flex items-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400"
              >
                <MxIcon name="info" className="h-3.5 w-3.5 shrink-0" />
                <span>{fieldError}</span>
              </p>
            ) : null}
          </div>
        );
      })}

      {captcha ? (
        <div className="space-y-1.5">
          <label htmlFor={captchaId} className="block text-sm font-medium text-mx-text">
            安全验证
            <span aria-hidden="true" className="ml-1 text-red-500">
              *
            </span>
          </label>
          <p id={captchaHintId} className="text-xs text-mx-muted">
            请输入右侧算术图片的整数计算结果；看不清可点击图片刷新。
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={captchaInputRef}
              id={captchaId}
              name="captcha_answer"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="done"
              required
              value={capAnswer}
              placeholder="计算结果"
              aria-invalid={capError ? "true" : "false"}
              aria-describedby={capError ? `${captchaHintId} ${captchaErrorId}` : captchaHintId}
              onChange={(e) => {
                const next = e.target.value;
                setCapAnswer(next);
                setCapDirty(true);
                if (capError && next.trim()) setCapError("");
              }}
              onBlur={() => {
                if (capDirty && !capAnswer.trim()) {
                  setCapError("请输入验证码计算结果");
                }
              }}
              className={[
                "min-h-11 w-32 rounded-xl border bg-mx-soft/60 px-3.5 py-2 text-base sm:text-sm text-mx-text placeholder:text-mx-muted transition-colors focus:bg-mx-surface focus:outline-none focus-visible:ring-2",
                capError
                  ? "border-red-500 focus:border-red-500 focus-visible:ring-red-500/25"
                  : "border-mx-border focus:border-mx-accent focus-visible:ring-mx-accent/30",
              ].join(" ")}
            />
            <button
              type="button"
              onClick={() => void refreshCaptcha()}
              aria-label="刷新算术验证码"
              title="点击刷新验证码"
              className="inline-flex h-11 min-w-[126px] items-center justify-center overflow-hidden rounded-xl border border-mx-border bg-white px-1 transition-colors hover:border-mx-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
            >
              {cap ? (
                <img
                  src={`data:image/svg+xml;utf8,${encodeURIComponent(cap.svg)}`}
                  alt="算术验证码"
                  width={120}
                  height={42}
                  className="h-[40px] w-[118px] object-contain"
                />
              ) : (
                <span className="text-xs text-slate-500">加载验证码…</span>
              )}
            </button>
          </div>
          {capError ? (
            <p
              id={captchaErrorId}
              className="flex items-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400"
            >
              <MxIcon name="info" className="h-3.5 w-3.5 shrink-0" />
              <span>{capError}</span>
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="space-y-3 pt-1">
        {status ? (
          <div
            role="status"
            aria-live="polite"
            className={[
              "flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm font-medium",
              status.ok
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400",
            ].join(" ")}
          >
            <MxIcon name={status.ok ? "check" : "info"} className="h-4 w-4 shrink-0" />
            <span>{status.text}</span>
          </div>
        ) : null}

        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-mx-accent px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-mx-accent-hover disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mx-accent"
        >
          <span>{busy ? "提交中…" : submitText}</span>
        </button>
      </div>
    </form>
  );
}
