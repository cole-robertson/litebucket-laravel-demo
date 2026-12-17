import { useFormContext } from '@inertiajs/react';
import { EyeIcon, EyeOffIcon } from 'lucide-react';
import { useId, useState, type ComponentProps, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';
import { Spinner } from '@/components/ui/spinner';

// Inertia's <Form> holds the server's validation errors; these fields read theirs by name,
// the way FluxProvider did for Flux inputs.
function useFieldError(name: string) {
    return useFormContext()?.errors[name];
}

interface FieldProps {
    name: string;
    label: string;
    aside?: ReactNode;
    error?: string;
}

export function TextField({
    name,
    label,
    aside,
    error: errorProp,
    ...props
}: FieldProps & Omit<ComponentProps<typeof Input>, 'name' | 'id'>) {
    const id = useId();
    const contextError = useFieldError(name);
    const error = errorProp ?? contextError;

    return (
        <Field data-invalid={error ? true : undefined}>
            <div className="flex items-center justify-between">
                <FieldLabel htmlFor={id}>{label}</FieldLabel>
                {aside}
            </div>
            <Input id={id} name={name} aria-invalid={error ? true : undefined} {...props} />
            <FieldError>{error}</FieldError>
        </Field>
    );
}

export function PasswordField({
    name,
    label,
    aside,
    error: errorProp,
    ...props
}: FieldProps & Omit<ComponentProps<typeof InputGroupInput>, 'name' | 'id' | 'type'>) {
    const id = useId();
    const contextError = useFieldError(name);
    const error = errorProp ?? contextError;
    const [visible, setVisible] = useState(false);

    return (
        <Field data-invalid={error ? true : undefined}>
            <div className="flex items-center justify-between">
                <FieldLabel htmlFor={id}>{label}</FieldLabel>
                {aside}
            </div>
            <InputGroup>
                <InputGroupInput
                    id={id}
                    name={name}
                    type={visible ? 'text' : 'password'}
                    aria-invalid={error ? true : undefined}
                    {...props}
                />
                <InputGroupAddon align="inline-end">
                    <InputGroupButton
                        size="icon-xs"
                        aria-label={visible ? 'Hide password' : 'Show password'}
                        aria-pressed={visible}
                        onClick={() => setVisible((value) => !value)}
                    >
                        {visible ? <EyeOffIcon /> : <EyeIcon />}
                    </InputGroupButton>
                </InputGroupAddon>
            </InputGroup>
            <FieldError>{error}</FieldError>
        </Field>
    );
}

export function SubmitButton({ children, processing: processingProp }: { children: ReactNode; processing?: boolean }) {
    const contextProcessing = useFormContext()?.processing;
    const processing = processingProp ?? contextProcessing;

    return (
        <Button type="submit" size="lg" className="w-full" disabled={processing}>
            {processing && <Spinner data-icon="inline-start" />}
            {children}
        </Button>
    );
}
