    import type { ChangeEvent, HTMLInputTypeAttribute } from "react";

    interface FromInputProps {
        id: string;
        label: string;
        type?: HTMLInputTypeAttribute;
        value: string;
        onChange: (event: ChangeEvent<HTMLInputElement>) => void;
        required?: boolean;
        error?: string;
        autoComplete?: string;
    }

    export function FormInput({
        id,
        label,
        type= "text",
        value,
        onChange,
        error = "",
        required = false,
        autoComplete,
    }: FromInputProps) {
        return (
            <div className="flex flex-col gap-2">
                <label htmlFor={id} className={`
                    text-xs font-bold uppercase tracking-wide flex items-center gap-1 ${
                        error ? "color-discord-danger" : "color-discord-muted"
                    }`}>
                        <span>{ label }</span>
                    {required && !error && (
                        <span className="color-discord-danger" aria-hidden="true">*</span>
                    )}
                    {error && (
                        <span className="normal-case italic font-medium text-[11px]">
                            - {error}
                        </span>
                    )}
                    </label>
                    <input 
                        id={id}
                        type={type}
                        value={value}
                        onChange={onChange}
                        autoComplete={autoComplete}
                        aria-invalid={Boolean(error)}
                        className={`w-full h-10 px-3 rounded-[3px] bg-discord-input text-discord-heading text-base outline-none transition-shadow ${
                            error ? "ring-1 ring-discord-danger focus:ring-2 focus:ring-discord-danger" : "focus:ring-2 focus:ring-discord-link"
                        }`}
                    />
            </div>
        );
    }