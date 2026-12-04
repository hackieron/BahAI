import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, type DefaultValues, type FieldValues, type Path, type Resolver } from 'react-hook-form';
import type { ZodType } from 'zod';

import { applyServerError } from './messages';
import { useIsOnline, useSubmitGuard } from './hooks';

type Options<V extends FieldValues> = {
  schema: ZodType<V, FieldValues>;
  defaultValues: DefaultValues<V>;
  /** Fields the server may report in 422 `errors`. */
  fields: readonly Path<V>[];
  /** Field that receives `invalid_code` / `invalid_credentials` (the one to retype). */
  codeField?: Path<V>;
  action: (values: V) => Promise<unknown>;
};

/**
 * react-hook-form + zod + one guarded submit: client validation first, server 422 `errors` mapped onto
 * fields, everything else as one form-level message. No double submit, no submit while offline.
 */
export function useServerForm<V extends FieldValues>({
  schema,
  defaultValues,
  fields,
  codeField,
  action,
}: Options<V>) {
  const form = useForm<V, unknown, V>({
    resolver: zodResolver(schema as never) as unknown as Resolver<V, unknown, V>,
    defaultValues,
    mode: 'onSubmit',
    reValidateMode: 'onChange',
  });
  const online = useIsOnline();
  const [formError, setFormError] = useState<string | null>(null);

  const guard = useSubmitGuard(async (values: V) => {
    setFormError(null);
    try {
      await action(values);
    } catch (error) {
      setFormError(
        applyServerError(
          error,
          fields,
          (field, message) => form.setError(field, { type: 'server', message }),
          codeField,
        ),
      );
    }
  });

  return {
    form,
    online,
    formError,
    pending: guard.pending,
    submit: form.handleSubmit((values) => guard.run(values)),
  };
}
